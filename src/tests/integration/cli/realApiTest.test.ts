/**
 * Live TVMaze API contract test
 *
 * The app skips items it can't parse and falls back to defaults for missing fields, so an API
 * change would quietly produce missing or "Unknown" shows. This calls the real API to catch that.
 * It runs in CI but not in the commit hook, so commits don't depend on TVMaze being reachable.
 */
import 'reflect-metadata';
import { describe, expect, it } from '@jest/globals';
import { FetchHttpClientImpl } from '../../../implementations/fetchHttpClientImpl.js';
import type { Show } from '../../../schemas/domain.js';
import { getTodayDate } from '../../../utils/dateUtils.js';
import {
  getNetworkScheduleUrl,
  getWebScheduleUrl,
  transformScheduleItem
} from '../../../utils/tvMazeUtils.js';

const API_TIMEOUT_MS = 30_000;

/**
 * Fetch a schedule and transform it, requiring that every item can be parsed
 */
async function fetchLiveShows(url: string): Promise<Show[]> {
  const { data } = await new FetchHttpClientImpl().get<unknown[]>(url);
  expect(data.length).toBeGreaterThan(0);

  const results = data.map(item => ({ item, show: transformScheduleItem(item) }));
  expect(results.filter(({ show }) => show === null).map(({ item }) => item)).toEqual([]);

  return results.map(({ show }) => show).filter(show => show !== null);
}

/**
 * Find shows where a field that is always present in real data fell back to its default
 */
function findFallbackShows(shows: Show[]): Show[] {
  return shows.filter(({ id, name, type, network }) =>
    id === 0 || name === 'Unknown Show' || type === 'unknown' || network === 'Unknown Network'
  );
}

/**
 * Require fields that individual shows may lack to be present on at least some shows
 */
function expectOptionalFieldsUsed(shows: Show[]): void {
  expect(shows.some(({ language }) => language !== null)).toBe(true);
  expect(shows.some(({ genres }) => genres.length > 0)).toBe(true);
  expect(shows.some(({ season, number }) => season > 0 && number > 0)).toBe(true);
}

describe('Live TVMaze API', () => {
  it('returns a network schedule the app can fully parse', async () => {
    // Act
    const shows = await fetchLiveShows(getNetworkScheduleUrl(getTodayDate(), 'US'));

    // Assert
    expect(findFallbackShows(shows)).toEqual([]);
    expectOptionalFieldsUsed(shows);
    expect(shows.some(({ airtime }) => airtime !== null)).toBe(true);
  }, API_TIMEOUT_MS);

  it('returns a streaming schedule the app can fully parse', async () => {
    // Act
    const shows = await fetchLiveShows(getWebScheduleUrl(getTodayDate()));

    // Assert (streaming shows often have no airtime)
    expect(findFallbackShows(shows)).toEqual([]);
    expectOptionalFieldsUsed(shows);
  }, API_TIMEOUT_MS);
});
