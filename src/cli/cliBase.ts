/**
 * Base CLI application functionality
 */
import type { ProcessOutput } from '../interfaces/processOutput.js';
import type { ScheduleName, TvShowService } from '../interfaces/tvShowService.js';
import type { ConfigService } from '../interfaces/configService.js';
import type { Show } from '../schemas/domain.js';
import { handleMainError, isDirectExecution } from '../utils/errorHandling.js';
import { OutputService } from '../interfaces/outputService.js';

/**
 * Base CLI application class with common functionality
 */
export class BaseCliApplication {
  /**
   * Create a new BaseCliApplication
   * @param tvShowService Service for fetching TV shows
   * @param configService Service for configuration
   */
  constructor(
    protected readonly tvShowService: TvShowService,
    protected readonly configService: ConfigService,
    protected readonly outputService: OutputService
  ) {}

  /**
   * Run the CLI application
   * @throws If fetching or rendering fails, so the caller can report the failure
   */
  public async run(): Promise<void> {
    const showOptions = this.configService.getShowOptions();
    const unavailable: ScheduleName[] = [];
    const shows = await this.tvShowService.fetchShows(showOptions, schedule => {
      unavailable.push(schedule);
    });
    await this.processShows(shows, unavailable);
  }
  
  /**
   * Process the fetched shows
   * @param shows The shows to process
   * @param unavailable Schedules that couldn't be fetched
   */
  protected async processShows(shows: Show[], unavailable: ScheduleName[]): Promise<void> {
    // Let the OutputService handle all rendering aspects
    await this.outputService.renderOutput(shows, unavailable);
  }
}

/**
 * Run the main function if this file is executed directly
 * @param appFactory Factory function to create a CLI application instance
 * @param processOutput Process output service for logging
 */
export function runMain(appFactory: () => BaseCliApplication, processOutput: ProcessOutput): void {
  if (isDirectExecution()) {
    void (async (): Promise<void> => {
      try {
        await appFactory().run();
      } catch (error: unknown) {
        handleMainError(error, processOutput);
      }
    })();
  }
}
