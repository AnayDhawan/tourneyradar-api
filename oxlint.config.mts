import cloudflare from '@cloudflare/oxlint-config';
import { defineConfig } from 'oxlint';

export default defineConfig({
  extends: [cloudflare],
  env: cloudflare.env,
  ignorePatterns: [...cloudflare.ignorePatterns, '**/dist/**'],
  rules: {
    // Style preferences this project does not enforce.
    curly: 'off',
    'import/consistent-type-specifier-style': 'off',
    'quality/no-chained-type-assertions': 'off',
    'quality/no-known-value-widening': 'off',
    'quality/no-unknown-returns': 'off',
    'typescript/array-type': 'off',
    'unicorn/catch-error-name': 'off',
    'unicorn/consistent-function-scoping': 'off',
    'unicorn/numeric-separators-style': 'off',
    'unicorn/prefer-number-properties': 'off',
    'unicorn/prefer-string-replace-all': 'off',
    'unicorn/prefer-top-level-await': 'off',
    // Logging to the console is intentional here.
    'no-console': 'off',
    // Type safety and framework rules, deferred: each finding needs its own decision.
    'quality/no-unsafe-dictionary-type': 'off',
    'typescript/no-non-null-assertion': 'off',
    'typescript/no-unsafe-argument': 'off',
    'typescript/no-unsafe-assignment': 'off',
    'typescript/no-unsafe-call': 'off',
    'typescript/no-unsafe-member-access': 'off',
    'typescript/no-unsafe-return': 'off',
    'typescript/no-unsafe-type-assertion': 'off',
    'typescript/use-unknown-in-catch-callback-variable': 'off',
    // Temporary: fixed rule by rule in the commits that follow.
    'prefer-const': 'off',
    'typescript/no-floating-promises': 'off',
  },
  overrides: [
    // The preset turns these back on per file type, so they are switched off again here.
    {
      files: ['**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}'],
      rules: {
        'typescript/no-floating-promises': 'off',
      },
    },
  ],
});
