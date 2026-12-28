import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/', 'build/', 'docs/', 'coverage/', 'node_modules/'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    languageOptions: {
      globals: {
        console: 'readonly',
        process: 'readonly',
        URL: 'readonly',
        Request: 'readonly',
        Response: 'readonly',
        AbortSignal: 'readonly',
        globalThis: 'readonly',
      },
    },
    rules: {
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
  {
    files: ['web/**'],
    languageOptions: {
      globals: { document: 'readonly', navigator: 'readonly', setTimeout: 'readonly', getSelection: 'readonly' },
    },
  },
  {
    files: ['test/**'],
    languageOptions: {
      globals: {
        Buffer: 'readonly',
        btoa: 'readonly',
        TextEncoder: 'readonly',
        structuredClone: 'readonly',
        Request: 'readonly',
        Response: 'readonly',
      },
    },
    rules: { 'no-control-regex': 'off' },
  },
);
