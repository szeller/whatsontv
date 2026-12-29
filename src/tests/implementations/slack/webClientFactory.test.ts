import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { createWebClient } from '../../../implementations/slack/webClientFactory.js';

// eslint-disable-next-line @typescript-eslint/require-await -- mock returns Promise
const respondDown = async (): Promise<Response> => new Response('down', { status: 500 });

describe('createWebClient', () => {
  const config = { token: 'test-token', channelId: 'test-channel', username: 'WhatsOnTV' };
  const message = { channel: config.channelId, text: 'hi' };

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('gives up after one retry when Slack keeps failing', async () => {
    // Arrange
    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockImplementation(respondDown);

    // Act & Assert
    await expect(
      createWebClient(config).chat.postMessage(message)
    ).rejects.toThrow();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('fails instead of waiting when rate limited', async () => {
    // Arrange
    const fetchSpy = jest.spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('', { status: 429, headers: { 'retry-after': '60' } }));

    // Act & Assert
    await expect(
      createWebClient(config).chat.postMessage(message)
    ).rejects.toThrow();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });
});
