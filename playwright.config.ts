import {availableParallelism} from 'node:os';

import {defineConfig, devices} from '@playwright/test';

const PORT = 5180;
const isCi = Boolean(process.env.CI);
// `npm run test:e2e` builds the app first, which makes every page load much faster. The visual UI follows changes in src/ instead.
const server = process.env.E2E_BUILT === 'true' ? 'vite preview --outDir node_modules/.cache/e2e-app' : 'vite';

/** The real app in a real browser, against local Firebase emulators. Start it with `npm run test:e2e`. */
export default defineConfig({
    testDir: 'e2e',
    outputDir: '.playwright/results',
    fullyParallel: true,
    forbidOnly: isCi,
    // A test that only passes on the second try is reported as flaky, so it still shows up in the report.
    retries: isCi ? 1 : 0,
    // In CI nothing else needs the machine.
    workers: isCi ? availableParallelism() : 2,
    timeout: 60_000,
    // The first page of a run waits for Vite to prepare the dependencies.
    expect: {timeout: 15_000},
    reporter: [['list'], ['html', {outputFolder: '.playwright/report', open: 'never'}], ...(isCi ? [['github'] as const] : [])],
    use: {
        ...devices['Desktop Chrome'],
        baseURL: `http://localhost:${PORT}`,
        // Recording takes a quarter of the time. In CI a test that fails runs again, and only then is it recorded.
        trace: isCi ? 'on-first-retry' : 'retain-on-failure',
        screenshot: 'only-on-failure',
    },
    webServer: {
        command: `npx ${server} --port ${PORT} --strictPort`,
        url: `http://localhost:${PORT}`,
        env: {VITE_USE_FIREBASE_EMULATORS: 'true'},
        reuseExistingServer: false,
        timeout: 60_000,
    },
});
