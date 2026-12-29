/**
 * Integration tests for ConfigService implementations
 * These tests verify that config files are actually loaded correctly,
 * unlike the unit tests which mock file operations.
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { CliConfigServiceImpl } from '../../implementations/text/cliConfigServiceImpl.js';
import { LambdaConfigServiceImpl } from '../../implementations/lambda/lambdaConfigServiceImpl.js';

describe('ConfigService Integration Tests', () => {
  describe('CliConfigServiceImpl', () => {
    const originalConfigFile = process.env.CONFIG_FILE;
    const originalArguments = process.argv;
    let directory: string;

    beforeEach(() => {
      // config.json is gitignored, so load a real file from a temporary folder instead
      directory = mkdtempSync(path.join(tmpdir(), 'whatsontv-'));
      const configFile = path.join(directory, 'config.json');
      writeFileSync(configFile, JSON.stringify({
        country: 'GB',
        timezone: 'Pacific/Kiritimati',
        minAirtime: '16:00',
        languages: ['Welsh'],
        types: ['Reality', 'Scripted']
      }));
      process.env.CONFIG_FILE = configFile;
      process.argv = ['node', 'whatsontv'];
    });

    afterEach(() => {
      jest.useRealTimers();
      process.argv = originalArguments;
      rmSync(directory, { recursive: true });
      if (originalConfigFile === undefined) {
        delete process.env.CONFIG_FILE;
      } else {
        process.env.CONFIG_FILE = originalConfigFile;
      }
    });

    it('loads config.json and returns valid show options', () => {
      // This test uses the real CliConfigServiceImpl, which reads from config.json
      const configService = new CliConfigServiceImpl();
      const options = configService.getShowOptions();

      // Verify the structure is correct
      expect(options).toHaveProperty('date');
      expect(options).toHaveProperty('country');
      expect(options).toHaveProperty('types');
      expect(options).toHaveProperty('networks');
      expect(options).toHaveProperty('genres');
      expect(options).toHaveProperty('languages');

      // Verify types are correct
      expect(typeof options.date).toBe('string');
      expect(typeof options.country).toBe('string');
      expect(Array.isArray(options.types)).toBe(true);
      expect(Array.isArray(options.networks)).toBe(true);
      expect(Array.isArray(options.genres)).toBe(true);
      expect(Array.isArray(options.languages)).toBe(true);
    });

    it('loads specific values from config.json', () => {
      const configService = new CliConfigServiceImpl();
      const options = configService.getShowOptions();

      // None of these are defaults, so they can only come from the file
      expect(options.country).toBe('GB');
      expect(options.minAirtime).toBe('16:00');
      expect(options.languages).toEqual(['Welsh']);
      expect(options.types).toEqual(['Reality', 'Scripted']);
    });

    it('lets command-line options override config.json', () => {
      process.argv = [
        'node', 'whatsontv', '--country', 'CA', '--minAirtime', '20:00', '--date', '2025-01-15'
      ];

      const options = new CliConfigServiceImpl().getShowOptions();

      expect(options).toMatchObject({
        country: 'CA', minAirtime: '20:00', date: '2025-01-15'
      });
    });

    it('uses the configured timezone to decide what today is', () => {
      // Noon UTC is already the next day in Kiritimati (UTC+14)
      jest.useFakeTimers({ now: new Date('2025-03-25T12:00:00Z') });

      const configService = new CliConfigServiceImpl();

      expect(configService.getShowOptions().date).toBe('2025-03-26');
      expect(configService.getDate().getDate()).toBe(26);
    });

    it('returns valid CLI options', () => {
      const configService = new CliConfigServiceImpl();
      const cliOptions = configService.getCliOptions();

      expect(cliOptions).toHaveProperty('debug');
      expect(cliOptions).toHaveProperty('groupByNetwork');
      expect(typeof cliOptions.debug).toBe('boolean');
      expect(typeof cliOptions.groupByNetwork).toBe('boolean');
    });

    it('returns a valid date', () => {
      const configService = new CliConfigServiceImpl();
      const date = configService.getDate();

      expect(date).toBeInstanceOf(Date);
      expect(date.getTime()).not.toBeNaN();
    });
  });

  describe('LambdaConfigServiceImpl', () => {
    let originalAppConfig: string | undefined;
    let originalDebug: string | undefined;

    beforeEach(() => {
      // Save original env vars
      originalAppConfig = process.env.APP_CONFIG;
      originalDebug = process.env.DEBUG;
      // Suppress console output during tests
      jest.spyOn(console, 'error').mockImplementation(() => { /* noop */ });
    });

    afterEach(() => {
      jest.restoreAllMocks();
      // Restore original env vars
      if (originalAppConfig === undefined) {
        delete process.env.APP_CONFIG;
      } else {
        process.env.APP_CONFIG = originalAppConfig;
      }
      if (originalDebug === undefined) {
        delete process.env.DEBUG;
      } else {
        process.env.DEBUG = originalDebug;
      }
    });

    it('loads config from APP_CONFIG environment variable', () => {
      // Set up test config
      process.env.APP_CONFIG = JSON.stringify({
        country: 'UK',
        languages: ['English', 'Spanish'],
        networks: ['BBC', 'ITV'],
        types: ['Scripted']
      });

      const configService = new LambdaConfigServiceImpl();
      const options = configService.getShowOptions();

      expect(options.country).toBe('UK');
      expect(options.languages).toEqual(['English', 'Spanish']);
      expect(options.networks).toEqual(['BBC', 'ITV']);
      expect(options.types).toEqual(['Scripted']);
    });

    it('uses default config when APP_CONFIG is not set', () => {
      delete process.env.APP_CONFIG;

      const configService = new LambdaConfigServiceImpl();
      const options = configService.getShowOptions();

      // Should have default values
      expect(options.country).toBe('US');
      expect(Array.isArray(options.types)).toBe(true);
      expect(Array.isArray(options.networks)).toBe(true);
    });

    it('throws when APP_CONFIG is invalid JSON', () => {
      process.env.APP_CONFIG = 'not valid json';

      // Defaults would post an unfiltered list
      expect(() => new LambdaConfigServiceImpl()).toThrow('APP_CONFIG is not valid');
    });

    it('merges partial config with defaults', () => {
      // Only set country, should use defaults for everything else
      process.env.APP_CONFIG = JSON.stringify({
        country: 'CA'
      });

      const configService = new LambdaConfigServiceImpl();
      const options = configService.getShowOptions();

      expect(options.country).toBe('CA');
      // Other fields should have default values
      expect(Array.isArray(options.types)).toBe(true);
      expect(Array.isArray(options.networks)).toBe(true);
    });

    it('reads DEBUG env var correctly', () => {
      process.env.APP_CONFIG = JSON.stringify({ country: 'US' });
      process.env.DEBUG = 'true';

      const configService = new LambdaConfigServiceImpl();
      expect(configService.isDebugMode()).toBe(true);
      // DEBUG cleanup handled by afterEach
    });
  });
});
