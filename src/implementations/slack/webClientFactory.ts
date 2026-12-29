import { WebClient } from '@slack/web-api';
import type { SlackConfig } from '../../types/configTypes.js';

/**
 * Create a Slack WebClient that gives up well within the Lambda's 30-second limit
 *
 * Slack's defaults retry for about 30 minutes with no request timeout, so the Lambda would be
 * killed before it could log the failure. One retry keeps the worst case near 11 seconds.
 */
export function createWebClient(config: SlackConfig): WebClient {
  return new WebClient(config.token, {
    retryConfig: { retries: 1 },
    timeout: 5000,
    rejectRateLimitedCalls: true
  });
}
