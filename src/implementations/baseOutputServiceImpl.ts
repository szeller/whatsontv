import type { OutputService } from '../interfaces/outputService.js';
import type { ScheduleName } from '../interfaces/tvShowService.js';
import type { ConfigService } from '../interfaces/configService.js';
import type { ShowFormatter } from '../interfaces/showFormatter.js';
import type { Show } from '../schemas/domain.js';
import { groupShowsByNetwork } from '../utils/showUtils.js';

/**
 * Base abstract class for output services
 * Implements the template method pattern for consistent output workflow
 * 
 * @template TOutput Type of the output produced by the formatter
 */
export abstract class BaseOutputServiceImpl<TOutput> implements OutputService {
  /**
   * Constructor with dependency injection
   * @param showFormatter Formatter for TV show output
   * @param configService Configuration service
   */
  constructor(
    protected readonly showFormatter: ShowFormatter<TOutput>,
    protected readonly configService: ConfigService
  ) {}

  /**
   * Describe why the list is incomplete
   * @param unavailable Schedules that couldn't be fetched
   * @returns The notice to show, or undefined when nothing is missing
   */
  private formatNotice(unavailable: ScheduleName[]): string | undefined {
    return unavailable.length === 0
      ? undefined
      : `⚠️ Incomplete list: TVMaze's ${unavailable.join(' and ')} schedule is unavailable`;
  }

  /**
   * Template method pattern for rendering output
   * This method defines the workflow and delegates specific steps to subclasses
   * @param shows List of shows to display
   */
  public async renderOutput(shows: Show[], unavailable: ScheduleName[] = []): Promise<void> {
    try {
      // Get date from ConfigService - standardized approach
      const date = this.configService.getDate();
      // Common preprocessing logic
      const networkGroups = groupShowsByNetwork(shows);
      
      // Debug information is now handled via structured logging (LoggerService.debug)
      // Set LOG_LEVEL=debug to see detailed debug information
      
      // Abstract methods to be implemented by subclasses
      await this.renderHeader(date);
      await this.renderContent(networkGroups, date, this.formatNotice(unavailable));
      await this.renderFooter();
    } catch (error) {
      await this.handleError(error);
      // Rethrow so callers can report the failure (non-zero exit, Lambda alarm)
      throw error;
    }
  }
  
  /**
   * Render the header section
   * @param date The date for which shows are being displayed
   */
  protected abstract renderHeader(date: Date): Promise<void>;
  
  /**
   * Render the main content section
   * @param networkGroups Shows grouped by network
   * @param date The date for which shows are being displayed
   * @param notice Warning to show when the list is incomplete
   */
  protected abstract renderContent(
    networkGroups: Record<string, Show[]>, 
    date: Date,
    notice?: string
  ): Promise<void>;
  
  /**
   * Render the footer section
   */
  protected abstract renderFooter(): Promise<void>;
  
  /**
   * Handle errors that occur during rendering
   * @param error The error that occurred
   */
  protected abstract handleError(error: unknown): Promise<void>;
}
