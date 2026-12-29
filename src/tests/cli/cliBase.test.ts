import 'reflect-metadata';
import {
  jest,
  describe,
  beforeEach,
  afterEach,
  it,
  expect
} from '@jest/globals';
import type { ConfigService } from '../../interfaces/configService.js';
import type { OutputService } from '../../interfaces/outputService.js';
import { createMockProcessOutput } from '../mocks/factories/processOutputFactory.js';
import type { Show } from '../../schemas/domain.js';
import type { CliOptions, AppConfig } from '../../types/configTypes.js';
import type { ShowOptions } from '../../schemas/config.js';
import { Fixtures } from '../helpers/fixtureHelper.js';
import { BaseCliApplication as BaseCliApp, runMain } from '../../cli/cliBase.js';

const TEST_DATE = '2023-01-01';

// Mock the console implementation to avoid actual console output during tests
jest.spyOn(console, 'log').mockImplementation(() => { /* noop */ });
jest.spyOn(console, 'error').mockImplementation(() => { /* noop */ });
jest.spyOn(console, 'warn').mockImplementation(() => { /* noop */ });

describe('CLI', () => {
  // Create mock services with proper typing
  const mockTvShowService = {
    getShows: jest.fn<() => Promise<Show[]>>().mockResolvedValue([]),
    getShowsByType: jest.fn<(type: string) => Promise<Show[]>>().mockResolvedValue([]),
    fetchShows: jest.fn<(options: ShowOptions) => Promise<Show[]>>().mockResolvedValue([]),
    isInitialized: jest.fn<() => boolean>().mockReturnValue(true)
  };

  const mockOutputService = {
    renderOutput: jest.fn<OutputService['renderOutput']>().mockResolvedValue()
  };

  const mockConfigService = {
    getCliOptions: jest.fn<() => CliOptions>().mockReturnValue({
      debug: false,
      groupByNetwork: true
    }),
    getShowType: jest.fn<() => string>().mockReturnValue('all'),
    getOutputFormat: jest.fn<() => string>().mockReturnValue('text'),
    getEnvironment: jest.fn<() => string>().mockReturnValue('test'),
    getShowOptions: jest.fn<() => ShowOptions>().mockReturnValue({
      date: TEST_DATE,
      country: 'US'
    }),
    getShowOption: jest.fn<(key: string) => unknown>().mockImplementation((key) => {
      const options = {
        date: TEST_DATE,
        country: 'US'
      };
      return options[key as keyof typeof options];
    }),
    getConfig: jest.fn<() => AppConfig>().mockReturnValue({
      country: 'US',
      types: ['Scripted', 'Reality'],
      networks: [],
      genres: [],
      languages: ['English'],
      notificationTime: '09:00',
      minAirtime: '18:00',
      slack: { 
        token: 'mock-token',
        channelId: 'mock-channel',
        username: 'WhatsOnTV'
      }
    }),
    getSlackOptions: jest.fn().mockReturnValue({
      token: 'test-token',
      channelId: 'test-channel'
    }),
    getHelpText: jest.fn<() => string>().mockReturnValue('Help Text')
  };

  // Create CLI application instance for testing
  let cliApp: BaseCliApp;

  beforeEach(() => {
    // Reset all mocks before each test
    jest.clearAllMocks();
    
    // Create CLI application with mock services
    cliApp = new BaseCliApp(
      mockTvShowService,
      mockConfigService as unknown as ConfigService,
      mockOutputService
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should display shows when no special flags are provided', async () => {
    // Arrange
    const mockShows = Fixtures.domain.getNetworkShows();
    mockTvShowService.fetchShows.mockResolvedValue(mockShows);

    // Act
    await cliApp.run();

    // Assert
    expect(mockTvShowService.fetchShows).toHaveBeenCalled();
    expect(mockOutputService.renderOutput).toHaveBeenCalledWith(mockShows, []);
  });

  it('should render fetched network shows', async () => {
    // Arrange
    const mockNetworkShows = Fixtures.domain.getNetworkShows();
    mockConfigService.getShowOptions.mockReturnValue({
      date: TEST_DATE,
      country: 'US'
    });
    mockTvShowService.fetchShows.mockResolvedValue(mockNetworkShows);

    // Act
    await cliApp.run();

    // Assert
    expect(mockTvShowService.fetchShows).toHaveBeenCalled();
    expect(mockOutputService.renderOutput).toHaveBeenCalledWith(mockNetworkShows, []);
  });

  it('should render fetched streaming shows', async () => {
    // Arrange
    const mockStreamingShows = Fixtures.domain.getStreamingShows();
    mockConfigService.getShowOptions.mockReturnValue({
      date: TEST_DATE,
      country: 'US'
    });
    mockTvShowService.fetchShows.mockResolvedValue(mockStreamingShows);

    // Act
    await cliApp.run();

    // Assert
    expect(mockTvShowService.fetchShows).toHaveBeenCalled();
    expect(mockOutputService.renderOutput).toHaveBeenCalledWith(mockStreamingShows, []);
  });

  it('should reject when fetching shows fails', async () => {
    // Arrange
    const testError = new Error('Test error');
    mockTvShowService.fetchShows.mockRejectedValue(testError);

    // Act & Assert
    await expect(cliApp.run()).rejects.toThrow(testError);
    expect(mockOutputService.renderOutput).not.toHaveBeenCalled();
  });

  it('should reject when rendering fails', async () => {
    // Arrange
    const testError = new Error('Render error');
    mockTvShowService.fetchShows.mockResolvedValue([]);
    mockOutputService.renderOutput.mockRejectedValueOnce(testError);

    // Act & Assert
    await expect(cliApp.run()).rejects.toThrow(testError);
  });

  it('should reject when reading options fails', async () => {
    // Arrange
    const testError = new Error('Unexpected test error');
    mockConfigService.getShowOptions.mockImplementation(() => {
      throw testError;
    });

    // Act & Assert
    await expect(cliApp.run()).rejects.toThrow(testError);
  });
});

describe('runMain', () => {
  const originalEnvironment = process.env;

  beforeEach(() => {
    process.env = { ...originalEnvironment, NODE_ENV: 'production' };
  });

  afterEach(() => {
    process.env = originalEnvironment;
    jest.restoreAllMocks();
  });

  it('should print the error and exit with a failure code when the app rejects', async () => {
    // Arrange
    const output = createMockProcessOutput();
    const errorSpy = jest.spyOn(output, 'error');
    const app = { run: jest.fn<() => Promise<void>>().mockRejectedValue(new Error('TVMaze down')) };

    // Act
    const exitCode = await new Promise(resolve => {
      jest.spyOn(process, 'exit').mockImplementation(code => {
        resolve(code);
        return undefined as never;
      });
      runMain(() => app as unknown as BaseCliApp, output);
    });

    // Assert
    expect(exitCode).toBe(1);
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('TVMaze down'));
  });
});
