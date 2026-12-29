import eslint from '@eslint/js';
import tseslint from '@typescript-eslint/eslint-plugin';
import tseslintParser from '@typescript-eslint/parser';
import importPlugin from 'eslint-plugin-import';
import securityPlugin from 'eslint-plugin-security';
import sonarjsPlugin from 'eslint-plugin-sonarjs';
import promisePlugin from 'eslint-plugin-promise';
import unicornPlugin from 'eslint-plugin-unicorn';
import jestPlugin from 'eslint-plugin-jest';

/**
 * ESLint v10 configuration with TypeScript-ESLint v8.x
 *
 * This configuration maintains compatibility with the project's formatting standards:
 * - Single quotes, semicolons required, no trailing commas, 2-space indent, 100 char width
 * - Strict type system with explicit function return types
 * - No floating promises or non-null assertions
 *
 * Enhanced with additional plugins for:
 * - Security (eslint-plugin-security)
 * - Code quality (eslint-plugin-sonarjs)
 * - Promise handling (eslint-plugin-promise)
 * - Modern JavaScript practices (eslint-plugin-unicorn)
 * - TypeScript type checking (integrated with ESLint)
 * - Jest testing (eslint-plugin-jest)
 */

// ── Shared rule groups ─────────────────────────────────────────────────────────

// Formatting and code-quality rules (non-TypeScript)
const baseRules = {
  // Import rules
  'import/no-unresolved': 'off', // TypeScript handles this
  'import/order': 'off',
  'import/no-duplicates': 'error',
  'import/no-cycle': 'error',

  // Formatting rules (aligned with project standards)
  'semi': ['error', 'always'],
  'quotes': ['error', 'single'],
  'max-len': ['error', { 'code': 100 }],
  'indent': ['error', 2],
  'comma-dangle': ['error', 'never'],
  'object-curly-spacing': ['error', 'always'],
  'array-bracket-spacing': ['error', 'never'],

  // Code quality rules
  'eqeqeq': 'error',
  'no-var': 'error',
  'prefer-const': 'error'
};

// TypeScript rules: strict-type-checked + stylistic-type-checked presets,
// plus custom additions not covered by any preset.
// The presets provide ~89 rules; we override 4 with custom options and add 8 more.
const tsRules = {
  // Preset: strict-type-checked (68 TS rules + base ESLint overrides)
  // Includes recommended + strict + type-checked rules
  ...tseslint.configs['strict-type-checked'].rules,

  // Preset: stylistic-type-checked (21 TS rules)
  // Includes stylistic + type-checked stylistic rules
  ...tseslint.configs['stylistic-type-checked'].rules,

  // ── Custom overrides (preset default is too strict for numbers) ──
  '@typescript-eslint/restrict-template-expressions': ['error', {
    allowNumber: true
  }],

  // ── Custom overrides (options differ from preset defaults) ──
  '@typescript-eslint/explicit-function-return-type': ['error', {
    allowExpressions: true,
    allowTypedFunctionExpressions: true
  }],
  '@typescript-eslint/no-unused-vars': ['error', {
    argsIgnorePattern: '^_',
    varsIgnorePattern: '^_',
    caughtErrorsIgnorePattern: '^_'
  }],
  '@typescript-eslint/ban-ts-comment': ['error', {
    'ts-expect-error': 'allow-with-description'
  }],
  '@typescript-eslint/no-extraneous-class': ['error', {
    allowStaticOnly: true
  }],

  // ── Additional rules not in any preset ──
  // Disabled: flags valid patterns like loadFixture<T>(): T and post<T, D>()
  '@typescript-eslint/no-unnecessary-type-parameters': 'off',
  '@typescript-eslint/strict-boolean-expressions': 'error',
  '@typescript-eslint/consistent-return': 'error',
  '@typescript-eslint/switch-exhaustiveness-check': 'error',
  '@typescript-eslint/require-array-sort-compare': 'error',
  '@typescript-eslint/strict-void-return': 'error',
  '@typescript-eslint/prefer-readonly': 'error',
  '@typescript-eslint/consistent-type-exports': 'error',
  '@typescript-eslint/promise-function-async': 'error'
};

// SonarJS overrides (shared between source and test configs)
const sonarjsOverrides = {
  // False positives: flags defensive coding, generic narrowing, Record indexing
  'sonarjs/different-types-comparison': 'off',
  // False positives: doesn't respect _ prefix convention (typescript-eslint handles this)
  'sonarjs/no-unused-vars': 'off',
  // False positives: flags intentional lexicographic sort on simple strings
  'sonarjs/no-alphabetical-sort': 'off',
  // Enable rules that are off in recommended but have zero violations
  'sonarjs/no-collapsible-if': 'error',
  'sonarjs/prefer-immediate-return': 'error',
  'sonarjs/prefer-object-literal': 'error',
  'sonarjs/no-nested-switch': 'error',
  'sonarjs/no-built-in-override': 'error',
  'sonarjs/no-for-in-iterable': 'error',
  'sonarjs/useless-string-operation': 'error',
  'sonarjs/operation-returning-nan': 'error',
  'sonarjs/shorthand-property-grouping': 'error',
  'sonarjs/no-wildcard-import': 'error',
  'sonarjs/nested-control-flow': 'error',
  'sonarjs/no-inconsistent-returns': 'error',
  'sonarjs/values-not-convertible-to-numbers': 'error',
  'sonarjs/no-duplicate-string': 'error'
};

// Unicorn rules: recommended preset with project-specific overrides
const unicornRules = {
  ...unicornPlugin.configs.recommended.rules,
  'unicorn/filename-case': 'off',          // Project uses camelCase filenames
  // Strips the conventional leading `*` from every JSDoc line, which editors re-insert
  'unicorn/no-asterisk-prefix-in-documentation-comments': 'off',
  'unicorn/no-null': 'off',               // Conflicts with Zod nullable() patterns
  'unicorn/no-array-sort': 'off',         // .toSorted() copies; in-place sort is intentional
  'unicorn/prevent-abbreviations': 'off',  // Too aggressive for our codebase
  // Same abbreviation/filename opinions as prevent-abbreviations/filename-case above
  'unicorn/name-replacements': 'off',
  // DI containers and Lambda cold-start init are intentionally side-effectful on import
  'unicorn/no-top-level-side-effects': 'off',
  // parseInt(x, 10) and Number(x) parse differently; our date/Zod parsing relies on parseInt
  'unicorn/prefer-number-coercion': 'off',
  // Allow `contains` as a boolean prefix; ignore well-named exported predicate functions
  'unicorn/consistent-boolean-name': ['error', {
    prefixes: { contains: true },
    ignore: ['fileExists', 'allShowsHaveNoAirtime']
  }]
};

// Promise rules: recommended preset + escalate warn rules to error
const promiseRules = {
  ...promisePlugin.configs['flat/recommended'].rules,
  'promise/always-return': 'error',
  'promise/no-return-in-finally': 'error',
  'promise/no-nesting': 'error',
  'promise/no-promise-in-callback': 'error',
  'promise/no-callback-in-promise': 'error',
  'promise/valid-params': 'error'
};

// ── Config array ────────────────────────────────────────────────────────────────

export default [
  // Global ignores
  {
    ignores: ['dist/**', 'cdk.out/**', 'node_modules/**', 'coverage/**']
  },
  eslint.configs.recommended,
  // Main source files configuration
  {
    files: ['src/**/*.ts'],
    ignores: ['src/**/*.test.ts', 'src/tests/**/*.ts'],
    languageOptions: {
      parser: tseslintParser,
      parserOptions: {
        ecmaVersion: 2022,
        sourceType: 'module',
        project: './tsconfig.json',
        tsconfigRootDir: import.meta.dirname
      },
      globals: {
        process: 'readonly',
        console: 'readonly',
        global: 'readonly',
        structuredClone: 'readonly'
      }
    },
    plugins: {
      '@typescript-eslint': tseslint,
      'import': importPlugin,
      'security': securityPlugin,
      'sonarjs': sonarjsPlugin,
      'promise': promisePlugin,
      'unicorn': unicornPlugin
    },
    rules: {
      ...baseRules,
      ...tsRules,

      // Security: recommended preset (all warn) + escalate key rules to error
      ...securityPlugin.configs.recommended.rules,
      'security/detect-eval-with-expression': 'error',
      'security/detect-buffer-noassert': 'error',
      'security/detect-unsafe-regex': 'error',
      'security/detect-new-buffer': 'error',
      'security/detect-object-injection': 'off', // Too many false positives in TS

      // SonarJS: recommended preset + disabled overlaps/deferred
      ...sonarjsPlugin.configs.recommended.rules,
      ...sonarjsOverrides,

      // Promise: recommended preset + escalations
      ...promiseRules,

      // Unicorn: recommended preset + overrides
      ...unicornRules,

      // Console rules
      'no-console': ['error', { allow: ['warn', 'error'] }]
    },
    linterOptions: {
      reportUnusedDisableDirectives: 'error'
    }
  },
  // CLI entry points: shebang scripts that also export factory functions for tests
  {
    files: ['src/cli/textCli.ts', 'src/cli/slackCli.ts'],
    rules: {
      'unicorn/no-exports-in-scripts': 'off'
    }
  },
  // Test files configuration
  {
    files: ['src/**/*.test.ts', 'src/tests/**/*.ts'],
    languageOptions: {
      parser: tseslintParser,
      parserOptions: {
        ecmaVersion: 2022,
        sourceType: 'module',
        project: './tsconfig.test.json',
        tsconfigRootDir: import.meta.dirname
      },
      globals: {
        process: 'readonly',
        console: 'readonly',
        global: 'readonly',
        structuredClone: 'readonly',
        ...jestPlugin.configs['flat/recommended'].languageOptions.globals
      }
    },
    plugins: {
      '@typescript-eslint': tseslint,
      'import': importPlugin,
      'jest': jestPlugin,
      'sonarjs': sonarjsPlugin,
      'promise': promisePlugin,
      'unicorn': unicornPlugin
    },
    rules: {
      ...baseRules,
      ...tsRules,

      // Jest: recommended + style presets
      ...jestPlugin.configs['flat/recommended'].rules,
      ...jestPlugin.configs['flat/style'].rules,
      // Override: use Jest's unbound-method instead of TypeScript's
      '@typescript-eslint/unbound-method': 'off',
      'jest/unbound-method': 'error',
      // Disable: false positives with Zod discriminated union type narrowing
      'jest/no-conditional-expect': 'off',

      // SonarJS: recommended preset + disabled overlaps/deferred
      ...sonarjsPlugin.configs.recommended.rules,
      ...sonarjsOverrides,

      // Promise: recommended preset + escalations
      ...promiseRules,

      // Unicorn: recommended preset + overrides
      ...unicornRules,

      // Relax rules for test files
      'no-console': 'off',
      // Tests use mocks, type assertions, and loose typing extensively
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      // Legitimate test-infrastructure patterns
      'unicorn/no-global-object-property-assignment': 'off', // mocking global Date, etc.
      'unicorn/no-error-property-assignment': 'off',         // setting error.stack in tests
      'unicorn/no-computed-property-existence-check': 'off', // dynamic `key in obj` in mocks
      'unicorn/no-non-function-verb-prefix': 'off'           // jest spy naming (e.g. getSpy)
    },
    linterOptions: {
      reportUnusedDisableDirectives: 'error'
    }
  }
];
