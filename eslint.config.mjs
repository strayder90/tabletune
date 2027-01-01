import {defineConfig, globalIgnores} from 'eslint/config';
import globals from 'globals';
import js from '@eslint/js';
import tslint from 'typescript-eslint';
import importPlugin from 'eslint-plugin-import';
import pluginReact from 'eslint-plugin-react';
import reactHooksPlugin from 'eslint-plugin-react-hooks';
import jsxA11yPlugin from 'eslint-plugin-jsx-a11y';

import {boundaries} from './eslint.boundaries.mjs';

const FORBIDDEN_IMPORTS = [
    {name: '@mui/material', importNames: ['Alert'], message: "Use '@modules/app/components/AppBanner' (or ErrorBanner, SuccessBanner, PageInfoBanner)."},
    {name: 'firebase/firestore', importNames: ['getDoc', 'getDocs', 'getDocFromServer', 'getDocsFromServer', 'onSnapshot'], message: "Use '@/services/formattedReads' or '@/services/liveReads', or '@/services/timedReads' for other shapes: a plain read can load forever, or answer with an empty list when there is no connection."},
    {name: '@mui/material/Alert', message: "Use '@modules/app/components/AppBanner' (or ErrorBanner, SuccessBanner, PageInfoBanner)."},
    {name: '@mui/icons-material', allowImportNames: ['SvgIconComponent'], message: "Import one icon at a time, such as '@mui/icons-material/Close': the index loads every MUI icon, which adds seconds to each test file."},
];

export default defineConfig([
    globalIgnores([
        'build/**/*',
        '**/__tests__/**',
        'dist/**',
        'dev-dist/**',
        'coverage/**',
        '.playwright/**',
        'vite.config.ts',
        'vitest.config.ts'
    ]),
    // Legacy scripts override — placed here so TS recommended configs don't override it
    // Node.js scripts (.mjs) — build tools, not browser code
    {
        files: ['scripts/**/*.mjs'],
        languageOptions: {
            globals: {
                ...globals.node,
            },
        },
        rules: {
            'no-console': 'off',
            'import/no-unresolved': 'off',
        },
    },
    js.configs.recommended,
    pluginReact.configs.flat.recommended,
    {
        settings: {
            react: {
                version: 'detect'
            }
        }
    },
    ...tslint.configs.recommended,
    {
        files: ['**/*.{js,jsx,ts,tsx}'],
        basePath: './src',
        languageOptions: {
            globals: {
                ...globals.browser,
                ...globals.node,
                ...globals.commonjs
            },
            parser: tslint.parser,
            parserOptions: {
                ecmaVersion: 'latest',
                sourceType: 'module',
                ecmaFeatures: {
                    jsx: true
                }
            }
        },
        plugins: {
            import: importPlugin,
            react: pluginReact,
            'react-hooks': reactHooksPlugin,
            'jsx-a11y': jsxA11yPlugin,
            '@typescript-eslint': tslint.plugin
        },
        settings: {
            'import/resolver': {
                typescript: {
                    alwaysTryTypes: true,
                    project: './tsconfig.json'
                }
            }
        },
        rules: {
            // General
            'padding-line-between-statements': ['warn', {
                blankLine: 'always',
                prev: '*',
                next: ['return', 'if', 'while', 'for', 'switch', 'try', 'class', 'function']
            }],
            eqeqeq: 'error',
            '@typescript-eslint/no-unused-vars': ['warn', {argsIgnorePattern: '^_', varsIgnorePattern: '^_'}],
            'no-unused-vars': 'off',
            'prefer-const': ['warn', {ignoreReadBeforeAssign: true}],
            'no-console': 'error',
            'comma-dangle': ['warn', {
                arrays: 'always-multiline',
                objects: 'always-multiline',
                imports: 'always-multiline',
                exports: 'only-multiline',
                functions: 'never'
            }],
            'jsx-quotes': ['warn', 'prefer-single'],
            'comma-style': ['warn', 'last'],
            'eol-last': ['warn', 'always'],
            'semi-style': ['warn', 'last'],
            'no-extra-semi': 'warn',
            'no-debugger': 'warn',
            'no-trailing-spaces': 'warn',
            quotes: ['warn', 'single', {avoidEscape: true}],
            '@typescript-eslint/typedef': ['error', {
                arrayDestructuring: false,                 // Require type annotations for array destructuring
                arrowParameter: false,                     // Require type annotations for parameters of arrow functions MAYBE NEED ON
                memberVariableDeclaration: true,          // Require type annotations for class fields
                objectDestructuring: false,               // Do not force noisy annotations on object destructuring
                parameter: true,                          // Require type annotations for parameters of functions/methods
                propertyDeclaration: true,                // Require type annotations for class properties
                variableDeclaration: false,               // Do not require explicit types for inferred local variables
                variableDeclarationIgnoreFunction: true,  // Ignore variables initialized with a function expression
            }],
            // Imports
            'import/no-unresolved': ['error', {commonjs: true, amd: true, ignore: ['\\.css$', 'virtual:.*']}],
            'import/named': 'warn',
            'import/namespace': 'warn',
            'import/default': 'error',
            'import/export': 'error',
            'import/order': ['warn', {
                groups: [['builtin', 'external'], 'internal', ['parent', 'sibling'], 'index'],
                'newlines-between': 'always'
            }],
            // React
            'react/no-deprecated': ['warn'],
            'react/jsx-filename-extension': ['warn', {extensions: ['.js', '.jsx', '.ts', '.tsx']}],
            'react/jsx-uses-vars': ['error'],
            // React 19 uses the automatic JSX runtime — no need for React in scope
            'react/react-in-jsx-scope': 'off',
            'react/jsx-uses-react': 'off',
            'react/prefer-stateless-function': ['error', {ignorePureComponents: true}],
            'react/jsx-no-duplicate-props': ['error', {ignoreCase: true}],
            'react/jsx-no-target-blank': ['error', {enforceDynamicLinks: 'always'}],
            'react/jsx-pascal-case': 'error',
            'react/jsx-fragments': ['warn'],
            'react/no-danger': 'error',
            'react/prefer-es6-class': 'error',
            'react/no-unknown-property': 'error',
            'react/no-unused-state': 'warn',
            'react/no-unused-prop-types': 'warn',
            'react-hooks/rules-of-hooks': 'error',
            'react-hooks/exhaustive-deps': 'warn',
            // JSX A11Y
            'jsx-a11y/anchor-is-valid': ['warn', {aspects: ['noHref', 'invalidHref', 'preferButton']}],
            'jsx-a11y/label-has-associated-control': ['error', {
                labelComponents: [],
                labelAttributes: [],
                controlComponents: [],
                depth: 3
            }],
            'jsx-a11y/click-events-have-key-events': 'warn',
            'jsx-a11y/no-noninteractive-element-interactions': 'warn',
            'jsx-a11y/no-autofocus': ['warn', {ignoreNonDOM: true}],
            'jsx-a11y/no-static-element-interactions': 'warn',
            // Additional recommended rules
            'jsx-a11y/alt-text': 'error', // Require alt text on <img>
            'jsx-a11y/aria-role': 'error', // Ensure valid ARIA roles
            'jsx-a11y/aria-props': 'error', // Ensure valid ARIA props
            'jsx-a11y/tabindex-no-positive': 'warn', // Discourage tabindex > 0
            'jsx-a11y/no-redundant-roles': 'warn', // Avoid redundant ARIA roles
            'jsx-a11y/media-has-caption': 'warn', // Require captions on <video> / <audio>
            'jsx-a11y/mouse-events-have-key-events': 'warn', // Mouse events should have keyboard equivalents
            'jsx-a11y/html-has-lang': 'error', // <html> should have lang attribute
            'jsx-a11y/lang': 'error', // Lang attribute must be valid
        }
    },
    // Alerts have one look: AppBanner and the banners built on it
    {
        files: ['src/**/*.{ts,tsx}'],
        ignores: ['src/modules/app/components/AppBanner.tsx'],
        rules: {
            'no-restricted-imports': ['error', {paths: FORBIDDEN_IMPORTS}],
            // They take a whole error from '@utils/errors/appError'. A lone message can be the words of Firebase, with ids and links.
            'no-restricted-syntax': ['error', {
                selector: 'JSXOpeningElement[name.name=/^(ErrorBanner|ErrorState|ErrorDialog|PageLoadError)$/] MemberExpression[property.name="message"]',
                message: "Pass toShownError(error, operation) or toLoadError(error, operation) from '@utils/errors/appError', not a message.",
            }],
        },
    },
    ...boundaries(FORBIDDEN_IMPORTS),
    // Legacy scripts override (.cjs files) — applied after TS recommended config
    {
        files: ['**/*.cjs'],
        languageOptions: {
            globals: {
                ...globals.node,
                ...globals.commonjs,
            },
        },
        rules: {
            'no-console': 'off',
            '@typescript-eslint/no-require-imports': 'off',
            '@typescript-eslint/no-unused-vars': 'off',
            'import/no-unresolved': 'off',
        },
    },
]);
