/**
 * Utilities for working with Jest in a type-safe way
 */
import { jest } from '@jest/globals';

/**
 * Creates a typed Jest mock function
 */
export function createTypedMock<T extends (...arguments_: unknown[]) => unknown>(): 
  jest.MockedFunction<T> {
  return jest.fn() as unknown as jest.MockedFunction<T>;
}

/**
 * Creates a typed Jest spy on an object method
 * This simpler version avoids complex type issues with Jest's spyOn
 */
export function createTypedSpy<T extends object, K extends keyof T>(
  object: T,
  method: K
): ReturnType<typeof jest.spyOn> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return jest.spyOn(object as any, method as any);
}

/**
 * Creates a mock implementation with the specified behavior
 */
export function createMockImplementation<T extends object>(
  implementation: Partial<Record<keyof T, unknown>> = {}
): jest.Mocked<T> {
  const mockedMethods = {} as Record<keyof T, jest.Mock>;
  for (const [key, value] of Object.entries(implementation)) {
    mockedMethods[key as keyof T] = jest.fn(
      typeof value === 'function'
        ? value as (...arguments_: unknown[]) => unknown
        : () => value
    );
  }

  return mockedMethods as unknown as jest.Mocked<T>;
}
