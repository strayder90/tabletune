import {defineConfig} from 'vitest/config';

import base from '../vitest.config';

/** The checks of the harness itself, and the benchmarks that need no browser. */
export default defineConfig({
    resolve: base.resolve,
    test: {
        environment: 'node',
        include: ['performance/*.test.ts', 'performance/*.load.ts'],
        // Benchmarks take turns, or they would measure each other.
        fileParallelism: false,
        testTimeout: 900_000,
        hookTimeout: 900_000,
    },
});
