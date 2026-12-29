import {defineConfig} from '@playwright/test';

const url = 'http://127.0.0.1:5182';

export default defineConfig({
    // One browser at a time and no second tries: a repeated benchmark would hide the slow run.
    workers: 1, retries: 0, timeout: 1_800_000, reporter: 'list',
    outputDir: `../.performance/${process.env.PERF_RUN}/browser-${process.env.PERF_PART}`,
    use: {baseURL: url, actionTimeout: 15_000, navigationTimeout: 30_000, serviceWorkers: 'block'},
    webServer: {
        cwd: process.cwd(), url,
        command: 'vite preview --config performance/vite.config.ts --outDir node_modules/.cache/perf-app --host 127.0.0.1 --port 5182 --strictPort --logLevel error',
    },
});
