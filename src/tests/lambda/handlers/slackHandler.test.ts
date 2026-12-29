/**
 * Tests for the real Lambda handler, with TVMaze and Slack mocked
 *
 * The errors alarm only fires when the handler throws, so failures must not be swallowed.
 */
import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { APIGatewayProxyEvent, APIGatewayProxyResult, Context } from 'aws-lambda';
import type { HttpClient } from '../../../interfaces/httpClient.js';
import type { SlackClient } from '../../../interfaces/slackClient.js';
import { createMockHttpClient } from '../../mocks/factories/httpClientFactory.js';
import {
  TvMazeScheduleItemBuilder
} from '../../fixtures/helpers/tvMazeFixtureBuilder.js';

const event = { httpMethod: 'GET', path: '/', headers: {} } as APIGatewayProxyEvent;
const context = {
  awsRequestId: 'test-request',
  functionName: 'test-function',
  functionVersion: '1',
  memoryLimitInMB: '256',
  getRemainingTimeInMillis: () => 30_000
} as Context;

const SHOW_NAME = 'Posted Show';

describe('slackHandler', () => {
  const originalEnvironment = process.env;
  const scheduleItem = TvMazeScheduleItemBuilder.createNetworkScheduleItem({
    showName: SHOW_NAME
  });
  const sendMessage = jest.fn<SlackClient['sendMessage']>();
  let httpClient: HttpClient;
  let invoke: () => Promise<APIGatewayProxyResult>;

  beforeAll(async () => {
    // The handler builds its container on import, so configure the environment first
    process.env = {
      ...originalEnvironment,
      APP_CONFIG: JSON.stringify({ country: 'US' }),
      SLACK_TOKEN: 'test-token',
      SLACK_CHANNEL: 'test-channel',
      LOG_LEVEL: 'silent'
    };
    const { handler } = await import('../../../lambda/handlers/slackHandler.js');
    const { container } = await import('../../../lambdaContainer.js');

    httpClient = createMockHttpClient();
    container.register('HttpClient', { useValue: httpClient });
    container.register('SlackClient', { useValue: { sendMessage } });
    invoke = async (): Promise<APIGatewayProxyResult> => handler(event, context);
  });

  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => { /* noop */ });
    sendMessage.mockReset().mockResolvedValue();
    jest.spyOn(httpClient, 'get').mockResolvedValue({
      data: [scheduleItem],
      status: 200,
      headers: {}
    });
  });

  afterAll(() => {
    process.env = originalEnvironment;
  });

  it('posts to Slack and returns success', async () => {
    // Act
    const result = await invoke();

    // Assert
    expect(result.statusCode).toBe(200);
    expect(sendMessage).toHaveBeenCalledTimes(1);
    const [message] = sendMessage.mock.calls[0];
    expect(message.channel).toBe('test-channel');
    expect(JSON.stringify(message.blocks)).toContain(SHOW_NAME);
  });

  it('says the list is incomplete when one schedule is down', async () => {
    // Arrange
    // eslint-disable-next-line @typescript-eslint/require-await -- mock returns Promise
    jest.spyOn(httpClient, 'get').mockImplementation(async (url) => {
      if (url.includes('/schedule/web')) {
        throw new Error('503');
      }
      return { data: [scheduleItem], status: 200, headers: {} };
    });

    // Act
    const result = await invoke();

    // Assert
    expect(result.statusCode).toBe(200);
    const blocks = JSON.stringify(sendMessage.mock.calls[0][0].blocks);
    expect(blocks).toContain('streaming schedule is unavailable');
    expect(blocks).toContain(SHOW_NAME);
  });

  it('throws without posting when TVMaze is down', async () => {
    // Arrange
    jest.spyOn(httpClient, 'get').mockRejectedValue(new Error('503'));

    // Act & Assert
    await expect(invoke()).rejects.toThrow('Failed to fetch TV schedules');
    expect(sendMessage).not.toHaveBeenCalled();
  });

  it('throws when Slack rejects the message', async () => {
    // Arrange
    sendMessage.mockRejectedValue(new Error('invalid_auth'));

    // Act & Assert
    await expect(invoke()).rejects.toThrow('invalid_auth');
  });
});
