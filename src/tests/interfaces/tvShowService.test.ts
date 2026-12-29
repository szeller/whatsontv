/**
 * Tests for the TvShowService interface
 * 
 * These tests focus on the interface contract and integration points,
 * rather than implementation details.
 */
import 'reflect-metadata';
import { 
  describe, 
  it, 
  beforeEach, 
  afterEach, 
  expect,
  jest
} from '@jest/globals';
import { container } from 'tsyringe';

import type { TvShowService } from '../../interfaces/tvShowService.js';
import type { HttpClient } from '../../interfaces/httpClient.js';
import { TvMazeServiceImpl } from '../../implementations/tvMazeServiceImpl.js';
import { createMockHttpClient } from '../mocks/factories/httpClientFactory.js';
import { groupShowsByNetwork } from '../../utils/showUtils.js';
import { Fixtures } from '../fixtures/index.js';
import type { Show } from '../../schemas/domain.js';
import { ShowBuilder } from '../fixtures/helpers/showFixtureBuilder.js';

const TEST_SUMMARY = 'Test summary';

// Load fixture data
const networkScheduleFixtures = Fixtures.tvMaze.getSchedule('network-schedule');
const webScheduleFixtures = Fixtures.tvMaze.getSchedule('web-schedule');

describe('TvShowService Interface', () => {
  let service: TvShowService;
  // Use type assertion to handle the mock type compatibility
  let mockHttpClient: HttpClient;

  beforeEach(() => {
    // Reset container for each test
    container.clearInstances();
    
    // Create a mock HttpClient
    mockHttpClient = createMockHttpClient();
    
    // Register the mock HTTP client
    container.registerInstance('HttpClient', mockHttpClient);
    
    // Create the service instance
    service = new TvMazeServiceImpl(mockHttpClient);
  });

  afterEach(() => {
    // Clean up after each test
    container.clearInstances();
  });

  describe('groupShowsByNetwork', () => {
    it('groups shows by network correctly', () => {
      // Create sample shows with different networks
      const shows: Show[] = [
        new ShowBuilder()
          .withId(1)
          .withName('CBS Show')
          .withNetwork('CBS')
          .withLanguage('English')
          .withType('Scripted')
          .withGenres(['Drama'])
          .withSummary(TEST_SUMMARY)
          .withAirtime('20:00')
          .withEpisode(1, 1)
          .build(),
        new ShowBuilder()
          .withId(2)
          .withName('NBC Show')
          .withNetwork('NBC')
          .withLanguage('English')
          .withType('Scripted')
          .withGenres(['Comedy'])
          .withSummary(TEST_SUMMARY)
          .withAirtime('21:00')
          .withEpisode(1, 2)
          .build(),
        new ShowBuilder()
          .withId(3)
          .withName('Another CBS Show')
          .withNetwork('CBS')
          .withLanguage('English')
          .withType('Scripted')
          .withGenres(['Drama'])
          .withSummary(TEST_SUMMARY)
          .withAirtime('22:00')
          .withEpisode(1, 3)
          .build()
      ];
      
      // Call the utility function
      const grouped = groupShowsByNetwork(shows);
      
      // Verify the result
      expect(grouped).toBeDefined();
      expect(hasNetwork(grouped, 'CBS')).toBe(true);
      expect(hasNetwork(grouped, 'NBC')).toBe(true);
      expect(getShowsCount(grouped, 'CBS')).toBe(2);
      expect(getShowsCount(grouped, 'NBC')).toBe(1);
    });
  });

  describe('fetchShows', () => {
    it('fetches the network schedule by default', async () => {
      // Mock the HTTP client to return network schedule data
      jest.spyOn(mockHttpClient, 'get').mockResolvedValue({
        data: networkScheduleFixtures,
        status: 200,
        headers: {}
      });
      
      // Call the method being tested
      const result = await service.fetchShows({});
      
      // Verify the result
      expect(result).toBeDefined();
      expect(result.length).toBeGreaterThan(0);
      
      // Verify the HTTP client was called with the correct URL pattern
      expect(mockHttpClient.get).toHaveBeenCalledWith(
        expect.stringContaining('schedule')
      );
    });

    it('fetches the web schedule by default', async () => {
      // Mock the HTTP client to return web schedule data
      jest.spyOn(mockHttpClient, 'get').mockResolvedValue({
        data: webScheduleFixtures,
        status: 200,
        headers: {}
      });
      
      // Call the method being tested
      const result = await service.fetchShows({});
      
      // Verify the result
      expect(result).toBeDefined();
      expect(result.length).toBeGreaterThan(0);
      
      // Verify the HTTP client was called with the correct URL pattern
      expect(mockHttpClient.get).toHaveBeenCalledWith(
        expect.stringContaining('web')
      );
    });
  });
});

// Helper functions for testing - use arrow functions to avoid 'this' scoping issues
const hasNetwork = (groups: Record<string, Show[]>, network: string): boolean => 
  Object.prototype.hasOwnProperty.call(groups, network);

const getShowsCount = (groups: Record<string, Show[]>, network: string): number => {
  return hasNetwork(groups, network) ? groups[network].length : 0;
};
