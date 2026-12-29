/**
 * Slack CLI Tests
 * 
 * Tests for Slack CLI error handling and service resolution
 */
import { describe, expect, test, beforeEach, afterEach, jest } from '@jest/globals';
import { container } from '../../slackContainer.js';
import { createSlackApp, createSlackAppWithContainer } from '../../cli/slackCli.js';

describe('Slack CLI Tests', () => {
  beforeEach(() => {
    // Mock console methods to suppress output during tests
    jest.spyOn(console, 'log').mockImplementation(() => { /* noop */ });
    jest.spyOn(console, 'error').mockImplementation(() => { /* noop */ });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('createSlackApp', () => {
    test('should create Slack app using global container', () => {
      // This tests the main createSlackApp function (line 31)
      const app = createSlackApp();
      expect(app).toBeDefined();
      expect(typeof app.run).toBe('function');
    });
  });

  describe('createSlackAppWithContainer error handling', () => {
    test.each([
      {
        scenario: 'missing SlackOutputService registration',
        errorMessage: 'SlackOutputService is not registered',
        expectedOutput: 'SlackOutputService'
      },
      {
        scenario: 'missing SlackFormatter registration',
        errorMessage: 'SlackFormatter is not registered',
        expectedOutput: 'SlackFormatter'
      },
      {
        scenario: 'generic service resolution errors',
        errorMessage: 'Generic service resolution error',
        expectedOutput: 'Error resolving services'
      }
    ])('should handle $scenario', ({ errorMessage, expectedOutput }) => {
      // Arrange: a container whose resolve throws for everything but ProcessOutput
      const testContainer = container.createChildContainer();
      const mockProcessOutput = { error: jest.fn() };
      testContainer.register('ProcessOutput', { useValue: mockProcessOutput });
      const mockResolve = jest.fn<(serviceName: string) => unknown>((serviceName) => {
        if (serviceName === 'ProcessOutput') {
          return mockProcessOutput;
        }
        throw new Error(errorMessage);
      });
      testContainer.resolve = mockResolve as unknown as typeof testContainer.resolve;

      // Act & Assert
      expect(() => {
        createSlackAppWithContainer(testContainer);
      }).toThrow(errorMessage);
      expect(mockProcessOutput.error).toHaveBeenCalledWith(
        expect.stringContaining(expectedOutput)
      );
    });
  });
});
