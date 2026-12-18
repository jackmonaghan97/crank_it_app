// Code-quality check run on every pull request (npm run lint). It looks for real mistakes (undefined names, typos,
// unreachable code, duplicate keys) in the site's scripts and in the <script> blocks inside each page, not for style.
import js from '@eslint/js';
import html from 'eslint-plugin-html';
import globals from 'globals';

export default [
  {
    ignores: ['dist/**', 'node_modules/**', 'archive/**', 'test-results/**', 'playwright-report/**', 'mobile-check-out/**',
      '**/data.js', '**/defs.js', '**/continents.js', '**/jetlap-map.js', 'games/site/google*.html'],
  },
  js.configs.recommended,
  {
    files: ['games/**/*.js', 'games/**/*.html'],
    plugins: { html },
    languageOptions: { ecmaVersion: 'latest', sourceType: 'script', globals: { ...globals.browser, ARCADE: 'writable', SC: 'writable', BP: 'writable', PS: 'writable', HS: 'writable' } },
  },
  {
    files: ['**/*.mjs'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: globals.node },
  },
  {
    files: ['tests/**'], // test code also runs inside the page (page.evaluate)
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
  {
    files: ['tools/**/*.js'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'commonjs', globals: { ...globals.node, ...globals.browser } },
  },
  {
    rules: {
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none', varsIgnorePattern: '^_' }],
      'no-empty': ['error', { allowEmptyCatch: true }],
    },
  },
  {
    files: ['games/*/data-tools/**'], // one-off data download scripts
    rules: { 'preserve-caught-error': 'off', 'no-control-regex': 'off' },
  },
];
