import type { WebClient } from '@slack/web-api';
import { injectable, inject } from 'tsyringe';
import type { ConfigService } from '../../interfaces/configService.js';
import type { LoggerService } from '../../interfaces/loggerService.js';
import {
  SlackSendError,
  type SlackClient,
  type SlackMessagePayload
} from '../../interfaces/slackClient.js';
import type { SlackConfig } from '../../types/configTypes.js';
import { createWebClient } from './webClientFactory.js';

/**
 * Implementation of the SlackClient interface
 * Handles sending messages to Slack using the Slack Web API
 */
@injectable()
export class SlackClientImpl implements SlackClient {
  private readonly _client: WebClient;
  private readonly _options: SlackConfig;
  private readonly logger: LoggerService;

  /**
   * Creates a new SlackClientImpl instance
   * @param configService The configuration service
   * @param webClientFactory Optional factory function for creating WebClient instances
   * @param logger The logger service
   */
  constructor(
    @inject('ConfigService') private readonly configService: ConfigService,
    @inject('WebClientFactory') 
    private readonly webClientFactory: ((config: SlackConfig) => WebClient) | undefined,
    @inject('LoggerService') logger?: LoggerService
  ) {
    this._options = this.configService.getSlackOptions();
    this.logger = logger?.child({ module: 'SlackClient' }) ?? {
      error: () => { /* noop */ },
      warn: () => { /* noop */ },
      info: () => { /* noop */ },
      debug: () => { /* noop */ },
      child: () => this.logger
    };
    
    // Use the factory if provided, otherwise create a new WebClient directly
    this._client = this.webClientFactory
      ? this.webClientFactory(this._options)
      : createWebClient(this._options);
  }

  /**
   * Send a message to Slack
   * @param payload The message payload to send
   * @returns Promise resolving when the message is sent
   */
  public async sendMessage(payload: SlackMessagePayload): Promise<void> {
    const startTime = Date.now();
    try {
      // Ensure channel is set
      if (!payload.channel || payload.channel === '') {
        payload.channel = this._options.channelId;
      }

      // Add default username if set in options
      const completePayload = {
        ...payload,
        username: (payload.username === undefined || payload.username === ''
          ? this._options
          : payload).username,
        icon_emoji: (payload.icon_emoji === undefined || payload.icon_emoji === ''
          ? this._options
          : payload).icon_emoji
      };

      // Send the message
      const result = await this._client.chat.postMessage(completePayload);
      
      if (!result.ok) {
        throw new Error(`Slack API returned error: ${result.error}`);
      }
      
      // Log successful message sending
      this.logger.info({
        channel: payload.channel,
        messageLength: payload.text.length,
        hasBlocks: payload.blocks !== undefined,
        blocksCount: payload.blocks?.length ?? 0,
        duration: Date.now() - startTime,
        timestamp: result.ts
      }, 'Successfully sent Slack message');
    } catch (error) {
      this.logger.error({
        error: String(error),
        channel: payload.channel,
        messageLength: payload.text.length,
        hasBlocks: payload.blocks !== undefined,
        blocksCount: payload.blocks?.length ?? 0,
        duration: Date.now() - startTime,
        stack: error instanceof Error ? error.stack : undefined
      }, 'Failed to send Slack message');
      throw new SlackSendError(`Failed to send Slack message: ${String(error)}`, { cause: error });
    }
  }
}
