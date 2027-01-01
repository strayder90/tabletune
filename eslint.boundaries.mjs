/**
 * Which part of the app may import which. A new import across a border fails lint, so it becomes a decision instead of an accident:
 * use a shared layer, or add the pair here and write down why in .ai/rules/module-rules.md. Never add one only to get a pass.
 */

const RULES = 'See .ai/rules/module-rules.md.';

/** What a feature may take from other features. `app` holds the shared UI and is open to all. */
const MAY_IMPORT = {
    administration: ['dashboard', 'settings'],
    analytics: ['dashboard'],
    app: ['authorization/components/Can.tsx', 'authorization/types.ts'],
    authorization: ['dashboard/hooks', 'settings/constants', 'venues/hooks'],
    dashboard: ['floorEditor', 'reservations'],
    events: ['authorization/components', 'dashboard'],
    floorEditor: ['dashboard', 'reservations'],
    floors: ['authorization/components', 'dashboard', 'floorEditor'],
    permissions: ['dashboard'],
    reservations: ['dashboard', 'floorEditor'],
    settings: ['dashboard'],
    staff: ['dashboard', 'settings/constants'],
    tables: ['dashboard', 'floorEditor', 'reservations'],
    venues: ['authorization/components', 'events', 'floors', 'staff'],
};

const features = Object.entries(MAY_IMPORT).map(([feature, others]) => ({
    target: `./src/modules/${feature}`,
    from: './src/modules',
    except: [...new Set([feature, 'app', ...others])].map((path) => `./${path}`),
    message: `${feature} may not use this feature. Use src/hooks, src/utils or modules/app. ${RULES}`,
}));

const layers = [
    {target: './src/utils', from: ['./src/modules', './src/redux', './src/hooks'], message: `src/utils holds pure helpers and knows nothing above it. ${RULES}`},
    {target: './src/services', from: ['./src/redux', './src/hooks'], message: `A service only reads and writes. State belongs in a hook. ${RULES}`},
    {target: './src/services', from: './src/modules', except: ['./permissions/constants'], message: `A service may not depend on a feature. ${RULES}`},
    {target: './src/hooks', from: './src/modules', except: ['./authorization/services', './floorEditor/utils'], message: `A shared hook may not depend on a feature. ${RULES}`},
];

/** The only places that talk to Firebase. */
const FIREBASE_FILES = [
    'src/firebase/**',
    'src/services/**',
    'src/modules/authorization/services/authService.ts',
    // Only the type of a timestamp.
    'src/utils/date-utils.ts',
    // Old examples that no page uses. Don't copy them.
    'src/utils/react-query/useFirestore*.ts',
];

/** `paths` are the other forbidden imports: ESLint keeps only the last setting of a rule, so the two have to stand together. */
export function boundaries(paths) {
    return [
        {
            files: ['src/**/*.{ts,tsx}'],
            rules: {'import/no-restricted-paths': ['error', {zones: [...features, ...layers]}]},
        },
        {
            files: ['src/**/*.{ts,tsx}'],
            ignores: [...FIREBASE_FILES, 'src/modules/app/components/AppBanner.tsx'],
            rules: {
                'no-restricted-imports': ['error', {
                    paths,
                    patterns: [{
                        regex: '^(@?firebase(/|$)|@/firebase/(firebase|authClient)$)',
                        message: 'Only services talk to Firebase: put the call in src/services and use it through a hook in src/hooks.',
                    }],
                }],
            },
        },
    ];
}

/** Every folder in src/modules needs a line above, or its imports would go unchecked. Tested in scripts/ci/__tests__. */
export const KNOWN_FEATURES = Object.keys(MAY_IMPORT);
