/**
 * Tests for the Slack Output Service Implementation
 */
import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { container } from 'tsyringe';
import { SlackOutputServiceImpl } from '../../../implementations/slack/slackOutputServiceImpl.js';
import { MockLoggerServiceImpl } from '../../../implementations/test/mockLoggerServiceImpl.js';
import type { SlackShowFormatter } from '../../../interfaces/showFormatter.js';
import { SlackSendError, type SlackClient } from '../../../interfaces/slackClient.js';
import type { ConfigService } from '../../../interfaces/configService.js';
import type { LoggerService } from '../../../interfaces/loggerService.js';
import type { NetworkGroups } from '../../../schemas/domain.js';
import { ShowBuilder } from '../../fixtures/helpers/showFixtureBuilder.js';
import { SlackShowFormatterFixture } from '../../fixtures/helpers/slackShowFormatterFixture.js';
import { groupShowsByNetwork } from '../../../utils/showUtils.js';

const MOCK_CHANNEL = 'mock-channel';
const TV_SHOWS_FOR = 'TV Shows for';

describe('SlackOutputServiceImpl', () => {
  let outputService: SlackOutputServiceImpl;
  let mockFormatter: jest.Mocked<SlackShowFormatter>;
  let mockSlackClient: jest.Mocked<SlackClient>;
  let mockConfigService: jest.Mocked<ConfigService>;
  let testShows: ReturnType<typeof ShowBuilder.createTestShow>[];
  // We'll use the testNetworkGroups in a future test if needed
  let _testNetworkGroups: NetworkGroups;

  beforeEach(() => {
    // Reset container for each test
    container.clearInstances();
    
    // Create test data
    testShows = [
      ShowBuilder.createTestShow({
        name: 'Test Show 1',
        network: 'Test Network'
      }),
      ShowBuilder.createTestShow({
        name: 'Test Show 2',
        network: 'Test Network'
      }),
      ShowBuilder.createTestShow({
        name: 'Test Show 3',
        network: 'Another Network'
      })
    ];
    
    // Create network groups
    _testNetworkGroups = groupShowsByNetwork(testShows);
    
    // Create mock dependencies with proper types
    mockFormatter = SlackShowFormatterFixture.createMockFormatter();
    
    mockSlackClient = {
      sendMessage: jest.fn<() => Promise<void>>().mockResolvedValue()
    };
    
    mockConfigService = {
      getDate: jest.fn().mockReturnValue(new Date('2022-12-28')),
      isDebugMode: jest.fn().mockReturnValue(false),
      getShowOptions: jest.fn().mockReturnValue({}),
      getSlackOptions: jest.fn().mockReturnValue({
        token: 'mock-token',
        channelId: MOCK_CHANNEL,
        username: 'WhatsOnTV Bot'
      }),
      getCliOptions: jest.fn().mockReturnValue({}),
      getShowOption: jest.fn().mockReturnValue(''),
      getConfig: jest.fn().mockReturnValue({})
    } as jest.Mocked<ConfigService>;
    
    // Register mocks in the container with the correct token names
    container.registerInstance('SlackShowFormatter', mockFormatter);
    container.registerInstance('SlackClient', mockSlackClient);
    container.registerInstance('ConfigService', mockConfigService);
    container.registerInstance<LoggerService>('LoggerService', new MockLoggerServiceImpl());
    
    // Create the service instance from the container
    outputService = container.resolve(SlackOutputServiceImpl);
  });

  afterEach(() => {
    // Restore all mocks
    jest.restoreAllMocks();
  });

  describe('renderOutput', () => {
    it('should format shows and send to Slack', async () => {
      // Arrange
      const mockBlocks = [SlackShowFormatterFixture.createHeaderBlock()];
      mockFormatter.formatNetworkGroups.mockReturnValue(mockBlocks);

      // Act
      await outputService.renderOutput(testShows);

      // Assert
      expect(mockFormatter.formatNetworkGroups).toHaveBeenCalled();

      // Should send a single combined message with header and content
      expect(mockSlackClient.sendMessage).toHaveBeenCalledTimes(1);

      // First block is the date header
      const dateHeaderMatcher = expect.objectContaining({
        type: 'header',
        text: expect.objectContaining({
          text: expect.stringContaining(TV_SHOWS_FOR)
        })
      });

      // Message should include both date header block and content blocks
      expect(mockSlackClient.sendMessage).toHaveBeenCalledWith({
        channel: MOCK_CHANNEL,
        text: expect.stringContaining(TV_SHOWS_FOR),
        blocks: [
          dateHeaderMatcher,
          // Remaining blocks are the formatted content
          ...mockBlocks
        ]
      });
    });
    
    it('should handle errors when formatting shows', async () => {
      // Arrange
      const error = new Error('Formatter error');
      mockFormatter.formatNetworkGroups.mockImplementation(() => {
        throw error;
      });
      
      // Act & Assert
      await expect(outputService.renderOutput(testShows)).rejects.toThrow('Formatter error');
      expect(mockSlackClient.sendMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          channel: MOCK_CHANNEL,
          text: 'Error formatting TV shows: Formatter error'
        })
      );
    });
    
    it('should not post an error message when Slack refused the first message', async () => {
      // Arrange
      const error = new SlackSendError('Slack API error');
      mockSlackClient.sendMessage.mockRejectedValue(error);

      // Act & Assert
      await expect(outputService.renderOutput(testShows)).rejects.toThrow(error);
      expect(mockSlackClient.sendMessage).toHaveBeenCalledTimes(1);
    });

    it('should handle errors when sending error message to Slack', async () => {
      // Arrange
      // First call throws an error, second call also throws (when trying to send error message)
      const firstError = new Error('Formatter failed');
      const secondError = new Error('Failed to send error message');
      
      mockFormatter.formatNetworkGroups.mockImplementation(() => {
        throw firstError;
      });
      
      mockSlackClient.sendMessage.mockRejectedValue(secondError);
      
      // Act & Assert — the original error wins over the failed error message
      await expect(outputService.renderOutput(testShows)).rejects.toThrow(firstError);
    });

    it('should handle empty shows array', async () => {
      // Arrange
      const emptyBlocks = [SlackShowFormatterFixture.createHeaderBlock()];
      mockFormatter.formatNetworkGroups.mockReturnValue(emptyBlocks);

      // Act
      await outputService.renderOutput([]);

      // Assert
      expect(mockFormatter.formatNetworkGroups).toHaveBeenCalledWith({});

      // Should send a single combined message with header and content
      expect(mockSlackClient.sendMessage).toHaveBeenCalledTimes(1);

      // First block is the date header
      const dateHeaderMatcher = expect.objectContaining({
        type: 'header',
        text: expect.objectContaining({
          text: expect.stringContaining(TV_SHOWS_FOR)
        })
      });

      // Message should include both date header block and content blocks
      expect(mockSlackClient.sendMessage).toHaveBeenCalledWith({
        channel: MOCK_CHANNEL,
        text: expect.stringContaining(TV_SHOWS_FOR),
        blocks: [
          dateHeaderMatcher,
          // Remaining blocks are the formatted content
          ...emptyBlocks
        ]
      });
    });
  });
  
  describe('renderFooter', () => {
    it('should not send any additional messages', async () => {
      // We need to access the protected method, so we'll create a test class
      class TestSlackOutputService extends SlackOutputServiceImpl {
        public async testRenderFooter(): Promise<void> {
          return this.renderFooter();
        }
      }
      
      // Create instance with our existing mocks
      const testService = new TestSlackOutputService(
        mockFormatter,
        mockSlackClient,
        mockConfigService
      );
      
      // Act
      await testService.testRenderFooter();
      
      // Assert - footer doesn't send any messages for Slack
      expect(mockSlackClient.sendMessage).not.toHaveBeenCalled();
    });
  });
  
  // Debug tests removed - debug functionality now uses structured logging (LoggerService.debug)
  // Set LOG_LEVEL=debug to see detailed debug information
  
  // Debug test removed - debug functionality now uses structured logging
  // Debug information is now emitted via LoggerService.debug instead of Slack messages
});
