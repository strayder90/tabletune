import {defineConfig} from 'vitest/config';
import {BaseSequencer} from 'vitest/node';
import type {TestSpecification} from 'vitest/node';
import {resolve} from 'path';

// CI runs the suite in parts. Each part records its results in .vitest/blob, and `npm run test:ci:merge` judges the whole.
const isPart = Boolean(process.env.COVERAGE_PART);

/** Shared with the emulator tests, which are one of the parts. */
export const partReporters = isPart
    ? {reporters: ['default', 'blob', ...(process.env.GITHUB_ACTIONS ? ['github-actions'] : [])]}
    : {};

/** The slowest test files. An outdated name only makes the parts less even: every file still runs in exactly one of them. */
const SLOW_TESTS = [
    'ReservationFormDialog.test.tsx',
    'StaffPage.test.tsx',
    'FloorEditorWorkflow.test.tsx',
    'ReservationsPage.test.tsx',
    'CreateStaffDialog.test.tsx',
    'RestaurantSchedulePage.test.tsx',
];

/** Deals the files out to the parts in turn, slow ones first. Vitest goes by chance, which can put most slow files in one part. */
class EvenParts extends BaseSequencer {
    async shard(files: TestSpecification[]): Promise<TestSpecification[]> {
        const {index, count} = this.ctx.config.shard!;
        const isSlow = ({moduleId}: TestSpecification) => SLOW_TESTS.some((name) => moduleId.endsWith(`/${name}`));
        const inOrder = files.toSorted((a, b) => a.moduleId < b.moduleId ? -1 : 1);

        return [...inOrder.filter(isSlow), ...inOrder.filter((file) => !isSlow(file))]
            .filter((_, position) => position % count === index - 1);
    }
}

export default defineConfig({
    resolve: {
        alias: {
            '@/': resolve(import.meta.dirname, 'src/') + '/',
            '@modules/': resolve(import.meta.dirname, 'src/modules/') + '/',
            '@appComponents/': resolve(import.meta.dirname, 'src/modules/app/components/') + '/',
            '@constants/': resolve(import.meta.dirname, 'src/modules/app/constants/') + '/',
            '@utils/': resolve(import.meta.dirname, 'src/utils/') + '/',
            '@assets/': resolve(import.meta.dirname, 'src/assets/') + '/',
            '@redux/': resolve(import.meta.dirname, 'src/redux/') + '/',
            'virtual:pwa-register/react': resolve(import.meta.dirname, 'src/testing/__mocks__/virtual-pwa-register-react.ts'),
        },
        extensions: ['.js', '.jsx', '.ts', '.tsx']
    },
    test: {
        ...partReporters,
        sequence: {sequencer: EvenParts},
        globals: true,
        environment: 'happy-dom',
        // Each file still gets its own window and modules, but library code is loaded once per worker.
        // A test that leaves a connection open keeps this pool from exiting; see src/testing/setup.ts.
        pool: 'vmThreads',
        // A page test takes a second on a laptop and several on a busy CI machine.
        testTimeout: 20_000,
        // Unit tests may import Firebase modules without a local .env file.
        env: {
            VITE_FIREBASE_API_KEY: 'test-api-key',
            VITE_FIREBASE_AUTH_DOMAIN: 'demo-tabletune.firebaseapp.com',
            VITE_FIREBASE_PROJECT_ID: 'demo-tabletune',
            VITE_FIREBASE_STORAGE_BUCKET: 'demo-tabletune.appspot.com',
            VITE_FIREBASE_MESSAGING_SENDER_ID: '123456789',
            VITE_FIREBASE_APP_ID: 'test-app-id',
            VITE_FIREBASE_MEASUREMENT_ID: 'test-measurement-id',
        },
        setupFiles: ['./src/testing/setup.ts'],
        // Only src/ holds vitest suites — scripts/rules-tests/*.test.mjs are
        // standalone Firestore emulator harnesses run via `npm run test:rules`.
        include: ['src/**/*.{test,spec}.{ts,tsx,js,jsx,mjs}'],
        coverage: {
            enabled: isPart,
            provider: 'v8',
            reporter: isPart ? [] : ['text', 'html', 'json', 'json-summary'],
            thresholds: isPart ? undefined : {
                lines: 90,
                functions: 90,
                branches: 90,
                statements: 90
            },
            // Names every source file, so one that no test loads counts as untested instead of going unseen.
            include: ['src/**/*.{ts,tsx}'],
            exclude: ['src/config/**', 'src/testing/**', '**/__tests__/**', '**/*.d.ts'],
        }
    }
});
