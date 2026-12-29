/**
 * Implementation of ConfigService for Lambda environment
 * Does not use yargs - reads configuration from APP_CONFIG environment variable
 */
import { injectable } from 'tsyringe';

import type { ShowOptions } from '../../schemas/config.js';
import type { AppConfig } from '../../types/configTypes.js';
import { getTodayDate } from '../../utils/dateUtils.js';
import { getDefaultConfig } from '../../utils/configUtils.js';
import { formatError } from '../../utils/errorHandling.js';
import { BaseConfigServiceImpl } from '../baseConfigServiceImpl.js';

@injectable()
export class LambdaConfigServiceImpl extends BaseConfigServiceImpl {
  /**
   * Create a new LambdaConfigServiceImpl
   */
  constructor() {
    super();
    this.initialize();
  }

  /**
   * Initialize the service from environment variables
   * @private
   */
  private initialize(): void {
    // Load configuration from APP_CONFIG env var (inlined by CDK at deploy time)
    this.appConfig = this.loadAppConfig();

    // Get date from environment variable or use today (in configured timezone)
    const timezone = this.appConfig.timezone;
    this.dateString = this.getOptionalEnv('DATE', getTodayDate(timezone));

    // Initialize CLI options from environment or defaults
    this.cliOptions = {
      debug: this.getOptionalEnv('DEBUG', 'false') === 'true',
      groupByNetwork: true
    };

    // Set show options from config
    this.showOptions = this.buildShowOptions();
  }

  /**
   * Load app configuration from APP_CONFIG environment variable
   * Falls back to default config if not set
   * @throws If it is set but can't be read
   * @private
   */
  private loadAppConfig(): AppConfig {
    const defaultConfig = getDefaultConfig();
    const appConfigEnvironment = process.env.APP_CONFIG;

    if (appConfigEnvironment === undefined || appConfigEnvironment.trim() === '') {
      // No APP_CONFIG set, use defaults
      return defaultConfig;
    }

    try {
      const parsed = JSON.parse(appConfigEnvironment) as Partial<AppConfig>;
      return {
        ...defaultConfig,
        ...parsed,
        slack: {
          ...defaultConfig.slack,
          ...parsed.slack
        }
      };
    } catch (error) {
      // Defaults would post an unfiltered list, so fail the run and let the alarm report it
      throw new Error(`APP_CONFIG is not valid: ${formatError(error)}`, { cause: error });
    }
  }

  /**
   * Build show options from the loaded config
   * @private
   */
  private buildShowOptions(): ShowOptions {
    return {
      date: this.dateString,
      country: this.appConfig.country,
      types: this.appConfig.types,
      networks: this.appConfig.networks,
      genres: this.appConfig.genres,
      languages: this.appConfig.languages,
      minAirtime: this.appConfig.minAirtime,
      excludeShowNames: this.appConfig.showNameFilter ?? []
    };
  }
}
