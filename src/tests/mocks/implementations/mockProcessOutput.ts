import 'reflect-metadata';
import { injectable } from 'tsyringe';

import type { ProcessOutput } from '../../../interfaces/processOutput.js';

/**
 * Mock implementation of ProcessOutput for testing
 * Captures all output for verification in tests
 */
@injectable()
export class MockProcessOutput implements ProcessOutput {
  private output: string[] = [];
  private calls: { method: string; args: unknown[] }[] = [];

  /**
   * Push non-null args to the output array
   */
  private pushArgs(arguments_: unknown[]): void {
    for (const argument of arguments_) {
      if (argument !== undefined && argument !== null) {
        this.output.push(typeof argument === 'string' ? argument : JSON.stringify(argument));
      }
    }
  }

  /**
   * Check if arguments match, handling partial matches
   * @param actual Actual arguments
   * @param expected Expected arguments
   * @returns True if arguments match
   */
  private argsMatch(actual: unknown[], expected: unknown[]): boolean {
    if (expected.length === 0) {
      return true;
    }

    if (expected.length > actual.length) {
      return false;
    }

    for (const [index, expectedArgument] of expected.entries()) {
      const actualArgument = actual[index];

      if (typeof expectedArgument === 'string' && typeof actualArgument === 'string') {
        if (!actualArgument.includes(expectedArgument)) {
          return false;
        }
      } else if (expectedArgument !== actualArgument) {
        return false;
      }
    }

    return true;
  }

  /**
   * Log a message to the captured output
   * @param message Message to log
   */
  log(message?: string): void {
    if (message === undefined) {
    	return;
    }

    this.output.push(message);
    this.calls.push({ method: 'log', args: [message] });
  }

  /**
   * Log an error message to stderr
   * @param message Error message to log
   * @param args Additional arguments
   */
  error(message?: string, ...args: unknown[]): void {
    if (message === undefined) {
    	return;
    }

    this.output.push(message);
    this.pushArgs(args);
    this.calls.push({ method: 'error', args: [message, ...args] });
  }

  /**
   * Log a warning message to the captured output
   * @param message Warning message to log
   * @param args Additional arguments
   */
  warn(message?: string, ...args: unknown[]): void {
    if (message === undefined) {
    	return;
    }

    // Format the warning message similar to console.warn
    // Don't add WARN: prefix as the real implementation doesn't
    this.output.push(`${message}${args.length > 0 ? ' ' + args.join(' ') : ''}`);
    this.calls.push({ method: 'warn', args: [message, ...args] });
  }

  /**
   * Log a message with a specific level to the captured output
   * @param level Log level (log or error)
   * @param message Message to log
   * @param args Additional arguments
   */
  logWithLevel(level: 'log' | 'error', message?: string, ...args: unknown[]): void {
    if (message === undefined) {
    	return;
    }

    if (level === 'log') {
      this.output.push(message);
    } else {
      // Format the error message similar to console.error
      this.output.push(`${message}${args.length > 0 ? ' ' + args.join(' ') : ''}`);
    }
    this.calls.push({ method: 'logWithLevel', args: [level, message, ...args] });
  }

  /**
   * Get the captured output
   * @returns Array of captured output lines
   */
  getOutput(): string[] {
    return [...this.output];
  }

  /**
   * Clear the captured output
   */
  clearOutput(): void {
    this.output = [];
    this.calls = [];
  }

  /**
   * Debug method to print the current output to the console
   * Only for use in test environments
   * @param prefix Optional prefix to add to each line
   */
  debugOutput(prefix = 'MockProcessOutput'): void {
    // Using error since it's allowed by the linting rules
    console.error(`--- ${prefix} captured output ---`);
    for (const [index, line] of this.output.entries()) {
      console.error(`[${index}]: ${line}`);
    }
    console.error(`--- End of ${prefix} captured output ---`);
  }

  /**
   * Check if a method was called with specific arguments
   * @param method Method name to check
   * @param args Arguments to match
   * @returns True if the method was called with the specified arguments
   */
  wasCalledWith(method: string, ...args: unknown[]): boolean {
    return this.calls.some(call => {
      if (call.method !== method) {
        return false;
      }

      // For error messages, we want to check if the actual message contains the expected message
      // This is because error messages might have additional information or formatting
      if (
        args.length === 1 &&
        typeof args[0] === 'string' &&
        call.args.length > 0 &&
        typeof call.args[0] === 'string'
      ) {
        return call.args[0].includes(args[0]);
      }

      // For exact matches
      if (args.length === call.args.length) {
        return args.every((argument, index) => argument === call.args[index]);
      }

      return false;
    });
  }

  /**
   * Get all calls to a specific method
   * @param method Method name to get calls for
   * @returns Array of argument arrays for each call
   */
  getCallsTo(method: string): unknown[][] {
    return this.calls
      .filter(call => call.method === method)
      .map(call => call.args);
  }
}
