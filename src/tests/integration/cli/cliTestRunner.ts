/**
 * CLI Test Runner Utility
 * 
 * This utility allows running the CLI with different arguments and capturing the output
 * for integration testing purposes.
 */
import { createCliAppWithContainer } from '../../../cli/textCli.js';
import type { CliArgs as CliArguments } from '../../../types/cliArgs.js';
import { container } from '../../../textCliContainer.js';
import type { HttpClient } from '../../../interfaces/httpClient.js';
import { PlainStyleServiceImpl } from '../../../implementations/test/plainStyleServiceImpl.js';
import { TextShowFormatterImpl } from '../../../implementations/text/textShowFormatterImpl.js';
import { TvMazeServiceImpl } from '../../../implementations/tvMazeServiceImpl.js';
import { createMockProcessOutput } from '../../mocks/factories/processOutputFactory.js';
import { createMockConfigService } from '../../mocks/factories/configServiceFactory.js';
import { getTodayDate } from '../../../utils/dateUtils.js';

/**
 * Run the CLI with the given arguments and capture the output
 * @param httpClient Client that answers the TVMaze requests
 * @param args CLI arguments
 * @returns Promise resolving to captured stdout, stderr, and exit code
 */
export async function runCli(
  httpClient: HttpClient,
  args: Partial<CliArguments> = {}
): Promise<{
  stdout: string[];
  stderr: string[];
  exitCode: number;
}> {
  // Set NODE_ENV to 'test' to suppress debug output
  process.env.NODE_ENV = 'test';

  // Capture output
  const stdout: string[] = [];
  const stderr: string[] = [];
  let exitCode = 0;

  // Create a mock console output instance using the factory
  const mockProcessOutput = createMockProcessOutput();

  // Store original methods to avoid unbound method issues
  const originalLogFunction = mockProcessOutput.log.bind(mockProcessOutput);
  const originalErrorFunction = mockProcessOutput.error.bind(mockProcessOutput);
  const originalWarnFunction = mockProcessOutput.warn.bind(mockProcessOutput);
  const originalLogWithLevelFunction = mockProcessOutput.logWithLevel.bind(mockProcessOutput);

  // Override methods to capture output in our format
  mockProcessOutput.log = (message?: string): void => {
    if (message !== undefined) {
      stdout.push(message);
    }
    // For testing, we'll call the original to allow debugging
    originalLogFunction(message);
  };

  mockProcessOutput.error = (message?: string, ...arguments_: unknown[]): void => {
    if (message !== undefined) {
      stderr.push([message, ...arguments_.map(String)].join(' '));
    }
    // For testing, we'll call the original to allow debugging
    originalErrorFunction(message, ...arguments_);
  };

  mockProcessOutput.warn = (message?: string, ...arguments_: unknown[]): void => {
    if (message !== undefined) {
      // Add warnings to stdout with a prefix to distinguish them
      const argumentsString = arguments_.map(String).join(' ');
      const warnMessage = `[WARN] ${message} ${argumentsString}`;
      stdout.push(warnMessage);
    }
    // For testing, we'll call the original to allow debugging
    originalWarnFunction(message, ...arguments_);
  };

  mockProcessOutput.logWithLevel = (
    level: 'log' | 'error', 
    message?: string, 
    ...arguments_: unknown[]
  ): void => {
    if (message !== undefined) {
      if (level === 'log') {
        stdout.push([message, ...arguments_.map(String)].join(' '));
      } else {
        stderr.push([message, ...arguments_.map(String)].join(' '));
      }
    }
    // For testing, we'll call the original to allow debugging
    originalLogWithLevelFunction(level, message, ...arguments_);
  };

  // Create child container for test isolation - no global container mutation
  const testContainer = container.createChildContainer();

  // Create a mock config service with the provided args using our factory
  const mockConfigService = createMockConfigService({
    showOptions: {
      date: args.date ?? getTodayDate(),
      country: args.country ?? 'US',
      types: args.types ?? [],
      networks: args.networks ?? [],
      genres: args.genres ?? [],
      languages: args.languages ?? []
    },
    cliOptions: {
      debug: true, // Enable debug mode for tests to get more output
      groupByNetwork: true
    },
    enhanceWithJestMocks: false
  });
  
  // Register services in isolated test container
  testContainer.register('ProcessOutput', { useValue: mockProcessOutput });
  testContainer.register('ConfigService', { useValue: mockConfigService });
  testContainer.register('HttpClient', { useValue: httpClient });
  testContainer.register('StyleService', { useClass: PlainStyleServiceImpl });

  // The app container's singletons would keep the first run's HTTP client and styles
  testContainer.register('TvShowService', { useClass: TvMazeServiceImpl });
  testContainer.register('TextShowFormatter', { useClass: TextShowFormatterImpl });
  
  try {
    await createCliAppWithContainer(testContainer).run();
  } catch (error) {
    // Like the real CLI, which exits non-zero only when the run rejects
    captureError(error, stderr);
    exitCode = 1;
  }
  
  return {
    stdout,
    stderr,
    exitCode
  };
}

/**
 * Capture an error into stderr
 */
function captureError(error: unknown, stderr: string[]): void {
  if (error instanceof Error) {
    const errorMessage = error.message || 'Unknown error';
    stderr.push(`Error: ${errorMessage}`);
    const errorStack = error.stack ?? '';
    if (errorStack !== '') {
      stderr.push(errorStack);
    }
  } else {
    stderr.push(`Error: ${String(error)}`);
  }
}
