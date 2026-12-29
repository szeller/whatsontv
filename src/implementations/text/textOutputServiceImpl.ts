import 'reflect-metadata';
import { inject, injectable } from 'tsyringe';

import type { ConfigService } from '../../interfaces/configService.js';
import type { TextShowFormatter } from '../../interfaces/showFormatter.js';
import type { Show } from '../../schemas/domain.js';
import type { ProcessOutput } from '../../interfaces/processOutput.js';
import { BaseOutputServiceImpl } from '../baseOutputServiceImpl.js';
import { createSeparator } from '../../utils/stringUtils.js';
import { formatDate } from '../../utils/dateUtils.js';
import { formatError, safeResolve } from '../../utils/errorHandling.js';

/**
 * Text output service for displaying TV show information
 * Extends the BaseOutputServiceImpl abstract class
 */
@injectable()
export class TextOutputServiceImpl extends BaseOutputServiceImpl<string> {
  private readonly version = '1.0.0'; // Could be imported from package.json
  protected readonly output: ProcessOutput;

  /**
   * Create a new TextOutputService
   * @param formatter Formatter for TV show output
   * @param output Process output utility
   * @param configService Configuration service
   */
  constructor(
    @inject('TextShowFormatter') formatter: TextShowFormatter,
    @inject('ProcessOutput') output: ProcessOutput,
    @inject('ConfigService') configService: ConfigService
  ) {
    super(formatter, configService);
    this.output = output;
  }

  /**
   * Render the header section
   * @param date The date for which shows are being displayed
   */
  protected async renderHeader(date: Date): Promise<void> {
    await safeResolve();
    
    // Create a header with app name and version
    const appHeader = `WhatsOnTV v${this.version}`;
    const separator = createSeparator();
    
    // Display header with date
    this.output.log('');
    this.output.log(appHeader);
    this.output.log(separator);
    this.output.log(`Shows for ${formatDate(date)}`);
    this.output.log('');
  }
  
  /**
   * Render the main content section
   * @param networkGroups Shows grouped by network
   * @param date The date for which shows are being displayed
   * @param notice Warning to show when the list is incomplete
   */
  protected async renderContent(
    networkGroups: Record<string, Show[]>, 
    _date: Date, // Prefix with underscore to indicate it's not used
    notice?: string
  ): Promise<void> {
    await safeResolve();
    
    if (notice !== undefined) {
      this.output.log(notice);
      this.output.log('');
    }

    if (Object.keys(networkGroups).length === 0) {
      this.output.log('No shows found for the specified criteria.');
      return;
    }
    
    // Format the shows using the formatter
    const formattedOutput = this.showFormatter.formatNetworkGroups(networkGroups);

    // Display each line of output
    for (const line of formattedOutput) {
      this.output.log(line);
    }
  }
  
  /**
   * Render the footer section
   */
  protected async renderFooter(): Promise<void> {
    await safeResolve();
    
    const separator = createSeparator();
    
    // Display footer
    this.output.log('');
    this.output.log(separator);
    this.output.log('Data provided by TVMaze API (https://api.tvmaze.com)');
  }
  
  // Debug information is now handled via structured logging (LoggerService.debug)
  // Use LOG_LEVEL=debug to see detailed debug information
  
  /**
   * Handle errors that occur during rendering
   * @param error The error that occurred
   */
  protected async handleError(error: unknown): Promise<void> {
    await safeResolve();
    
    this.output.error(formatError(error, 'Error: '));
  }
}
