// @ts-check
import eslint from '@eslint/js';
import eslintPluginPrettierRecommended from 'eslint-plugin-prettier/recommended';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: ['eslint.config.mjs'],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  eslintPluginPrettierRecommended,
  {
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.jest,
      },
      sourceType: 'commonjs',
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-floating-promises': 'warn',
      '@typescript-eslint/no-unsafe-argument': 'warn',
      "prettier/prettier": ["error", { endOfLine: "auto" }],
      // Climbing out of a directory hides where a module really lives and breaks
      // the moment a file moves. Import through the `@api/*` alias instead.
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['../*', '..'],
              message:
                'Parent-relative imports are banned — use the @api/* path alias.',
            },
          ],
        },
      ],
    },
  },
  {
    // Every endpoint is defined in packages/contracts first and handled with
    // `@TsRestHandler` (ADR-0005), so its path and verb come from the contract.
    files: ['src/**/*.controller.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "Decorator > CallExpression[callee.name='Controller'][arguments.length>0]",
          message:
            'Use a bare @Controller(): the path comes from the ts-rest contract.',
        },
        {
          selector:
            "ImportDeclaration[source.value='@nestjs/common'] > ImportSpecifier[imported.name=/^(Get|Post|Put|Patch|Delete|All|Head|Options)$/]",
          message:
            'Handle the contract route with @TsRestHandler instead of a Nest verb decorator.',
        },
      ],
    },
  },
);
