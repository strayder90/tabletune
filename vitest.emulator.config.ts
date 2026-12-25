import {defineConfig} from 'vitest/config';
import base, {partReporters} from './vitest.config';

export default defineConfig({
    ...base,
    test: {
        ...partReporters,
        globals: true,
        environment: 'node',
        setupFiles: [],
        include: ['src/services/__tests__/*.emulator.test.ts'],
        // They share one emulator and each empties it before a test.
        fileParallelism: false,
        coverage: base.test?.coverage,
    },
});
