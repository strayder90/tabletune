import {defineConfig} from 'vitest/config';
import base from './vitest.config';

export default defineConfig({
    ...base,
    test: {
        globals: true,
        environment: 'node',
        setupFiles: [],
        include: ['src/services/__tests__/reservation-transactions.emulator.test.ts'],
    },
});
