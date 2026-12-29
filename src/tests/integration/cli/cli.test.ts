/**
 * CLI Integration Tests
 * 
 * These tests verify that the CLI works correctly with different arguments
 * and produces the expected output.
 */
import { runCli } from './cliTestRunner.js';
import { createMockHttpClient } from '../../mocks/factories/httpClientFactory.js';
import type { HttpClient, HttpResponse } from '../../../interfaces/httpClient.js';
import { getTodayDate } from '../../../utils/dateUtils.js';
import { 
  getNetworkScheduleUrl, 
  getWebScheduleUrl, 
  setupTvMazeMocks 
} from '../../testutils/tvMazeTestUtils.js';
import { Fixtures } from '../../fixtures/index.js';
import { describe, expect, test, beforeEach, afterEach, jest } from '@jest/globals';

/**
 * Fixture shows missing from the CLI output
 * @param stdout Lines the CLI printed
 * @param names Show names that should appear
 * @returns Names that no line contains
 */
function findMissing(stdout: string[], names: string[]): string[] {
  return names.filter(name => stdout.every(line => !line.includes(name)));
}

describe('CLI Integration Tests', () => {
  const today = getTodayDate();
  let mockHttpClient: HttpClient;

  beforeEach(() => {
    // Mock console methods to suppress output
    jest.spyOn(console, 'log').mockImplementation(() => { /* noop */ });
    jest.spyOn(console, 'error').mockImplementation(() => { /* noop */ });
    jest.spyOn(console, 'warn').mockImplementation(() => { /* noop */ });

    mockHttpClient = createMockHttpClient();
    setupTvMazeMocks(mockHttpClient, today);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Basic functionality', () => {
    const networkNames = Fixtures.tvMaze.getNetworkSchedule().map(item => item.show.name ?? '');
    const webNames = Fixtures.tvMaze.getWebSchedule().map(item => item._embedded.show.name ?? '');

    test('should display every network and web show by default', async () => {
      // Act
      const result = await runCli(mockHttpClient);

      // Assert
      expect(networkNames.length).toBeGreaterThan(0);
      expect(webNames.length).toBeGreaterThan(0);
      expect(findMissing(result.stdout, [...networkNames, ...webNames])).toEqual([]);
      expect(result.exitCode).toBe(0);
    });

    test('should display only network shows when the web schedule is empty', async () => {
      // Arrange
      const webUrl = getWebScheduleUrl(today);
      const networkData = Fixtures.tvMaze.getNetworkSchedule();
      // eslint-disable-next-line @typescript-eslint/require-await -- mock returns Promise
      jest.spyOn(mockHttpClient, 'get').mockImplementation(async (url) => ({
        status: 200,
        headers: {},
        data: url === webUrl ? [] : networkData
      }));

      // Act
      const result = await runCli(mockHttpClient);

      // Assert
      expect(findMissing(result.stdout, networkNames)).toEqual([]);
      expect(findMissing(result.stdout, webNames)).toEqual(webNames);
    });
  });
  
  describe('Error handling', () => {
    test('should fail when every API response is malformed', async () => {
      // Set up a malformed response for the network schedule endpoint
      const networkUrl = getNetworkScheduleUrl(today);
      const respondMalformed = (url: string): HttpResponse<unknown> => {
        if (url === networkUrl) {
          return {
            status: 200,
            headers: { 'content-type': 'application/json' },
            data: '{ "malformed": "json", missing closing bracket and quotes'
          };
        }
        if (url === getWebScheduleUrl(today)) {
          return {
            status: 200,
            headers: { 'content-type': 'application/json' },
            data: '{ "also": "malformed", ]'
          };
        }
        return {
          status: 404,
          headers: {},
          data: null
        };
      };
      // eslint-disable-next-line @typescript-eslint/require-await -- mock returns Promise
      jest.spyOn(mockHttpClient, 'get').mockImplementation(async (url) => respondMalformed(url));
      
      // Run the CLI, which queries both endpoints
      const result = await runCli(mockHttpClient);
      
      // Showing no shows would hide the outage, so the run fails and says why
      expect(result.exitCode).toBe(1);
      expect(result.stderr[0]).toContain('Failed to fetch TV schedules');
      expect(result.stderr[0]).toContain('returned string instead of a list');
    });
  });
});
