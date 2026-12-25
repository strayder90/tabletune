import {defineConfig, devices} from '@playwright/test';

const PORT = 5180;
const isCi = Boolean(process.env.CI);

/** The real app in a real browser, against local Firebase emulators. Start it with `npm run test:e2e`. */
export default defineConfig({
    testDir: 'e2e',
    outputDir: '.playwright/results',
    fullyParallel: true,
    forbidOnly: isCi,
    // A test that only passes on the second try is reported as flaky, so it still shows up in the report.
    retries: isCi ? 1 : 0,
    workers: 2,
    timeout: 60_000,
    // The first page of a run waits for Vite to prepare the dependencies.
    expect: {timeout: 15_000},
    reporter: [['list'], ['html', {outputFolder: '.playwright/report', open: 'never'}], ...(isCi ? [['github'] as const] : [])],
    use: {
        ...devices['Desktop Chrome'],
        baseURL: `http://localhost:${PORT}`,
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
    },
    webServer: {
        command: `npx vite --port ${PORT} --strictPort`,
        url: `http://localhost:${PORT}`,
        env: {VITE_USE_FIREBASE_EMULATORS: 'true'},
        reuseExistingServer: false,
        timeout: 60_000,
    },
});
