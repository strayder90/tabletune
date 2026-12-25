// React's own rules for code that is slow or behaves oddly: refs read while rendering, state set inside effects.
// Older code still breaks them, so CI shows them as advice on changed lines only (scripts/ci/advice.mjs).
import tslint from 'typescript-eslint';
import reactHooksPlugin from 'eslint-plugin-react-hooks';

// These two already block in eslint.config.mjs.
const ENFORCED = ['react-hooks/rules-of-hooks', 'react-hooks/exhaustive-deps'];
const advised = Object.keys(reactHooksPlugin.configs.flat.recommended.rules).filter((rule) => !ENFORCED.includes(rule));

export default [{
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['**/__tests__/**'],
    languageOptions: {parser: tslint.parser, parserOptions: {ecmaFeatures: {jsx: true}}},
    // Comments that switch off rules of the main configuration are not stale here.
    linterOptions: {reportUnusedDisableDirectives: 'off'},
    // The main configuration's plugin has to exist for those comments to be understood.
    plugins: {'react-hooks': reactHooksPlugin, '@typescript-eslint': tslint.plugin},
    rules: Object.fromEntries(advised.map((rule) => [rule, 'warn'])),
}];
