import js from '@eslint/js';
import tsPlugin from '@typescript-eslint/eslint-plugin';
import tsParser from '@typescript-eslint/parser';
import prettier from 'eslint-config-prettier';

/** @type {import('eslint').Linter.Config[]} */
export default [
  js.configs.recommended,
  {
    files: ['**/*.ts', '**/*.tsx'],
    plugins: {
      '@typescript-eslint': tsPlugin,
    },
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        project: true,
      },
    },
    rules: {
      ...tsPlugin.configs['recommended'].rules,
      // TypeScript already resolves globals; no-undef only produces false positives here.
      'no-undef': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/no-explicit-any': 'warn',
      // Climbing out of a directory hides where a module really lives and breaks
      // the moment a file moves. Every workspace exposes a path alias instead:
      // `@api/*` in apps/api, `@db/*` in packages/db, `@/*` in packages/contracts.
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['../*', '..'],
              message:
                "Parent-relative imports are banned — use this workspace's path alias (@api/*, @db/*, @/*).",
            },
          ],
        },
      ],
    },
  },
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      '**/.turbo/**',
      '**/coverage/**',
      'apps/web/src/routeTree.gen.ts',
    ],
  },
  prettier,
];
