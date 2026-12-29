/**
 * Slack app tests that are isolated from TVMaze and Slack
 */
import { describe, expect, test } from '@jest/globals';
import { container } from '../../../slackContainer.js';
import { createSlackAppWithContainer } from '../../../cli/slackCli.js';
import { TvMazeServiceImpl } from '../../../implementations/tvMazeServiceImpl.js';
import { createMockConfigService } from '../../mocks/factories/configServiceFactory.js';
import { createMockHttpClient } from '../../mocks/factories/httpClientFactory.js';
import { createMockProcessOutput } from '../../mocks/factories/processOutputFactory.js';
import { createMockSlackClient } from '../../mocks/factories/slackClientFactory.js';
import { TvMazeScheduleItemBuilder } from '../../fixtures/helpers/tvMazeFixtureBuilder.js';

describe('Slack app', () => {
  test('should post the fetched shows without calling external services', async () => {
    // Arrange
    const item = TvMazeScheduleItemBuilder.createNetworkScheduleItem({ showName: 'Isolated Show' });
    const mockSlackClient = createMockSlackClient();
    const testContainer = container.createChildContainer();
    testContainer.register('ProcessOutput', { useValue: createMockProcessOutput() });
    testContainer.register('ConfigService', {
      useValue: createMockConfigService({ enhanceWithJestMocks: false })
    });
    testContainer.register('SlackClient', { useValue: mockSlackClient });
    testContainer.register('HttpClient', {
      useValue: createMockHttpClient({
        defaultResponse: { data: [item], status: 200, headers: {} }
      })
    });
    // The app container's singleton would keep its own HTTP client
    testContainer.register('TvShowService', { useClass: TvMazeServiceImpl });

    // Act
    await createSlackAppWithContainer(testContainer).run();

    // Assert
    const messages = mockSlackClient.getMessages();
    expect(messages).toHaveLength(1);
    expect(JSON.stringify(messages[0].blocks)).toContain('Isolated Show');
  });
});
