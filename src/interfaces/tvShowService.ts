/**
 * Interface for services that fetch TV show information
 */
import type { Show } from '../schemas/domain.js';
import type { ShowOptions } from '../schemas/config.js';

/**
 * A TVMaze schedule that shows are fetched from
 */
export type ScheduleName = 'network' | 'streaming';

export interface TvShowService {
  /**
   * Fetch shows with filtering options
   * @param options Options for filtering shows
   * @param onUnavailable Called for each schedule missing from an incomplete result
   * @returns Promise resolving to array of shows
   */
  fetchShows(
    options: ShowOptions,
    onUnavailable?: (schedule: ScheduleName) => void
  ): Promise<Show[]>;
}
