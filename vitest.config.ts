import {defineConfig} from 'vitest/config';
import {resolve} from 'path';

export default defineConfig({
    resolve: {
        alias: {
            '@/': resolve(__dirname, 'src/') + '/',
            '@modules/': resolve(__dirname, 'src/modules/') + '/',
            '@appComponents/': resolve(__dirname, 'src/modules/app/components/') + '/',
            '@constants/': resolve(__dirname, 'src/modules/app/constants/') + '/',
            '@utils/': resolve(__dirname, 'src/utils/') + '/',
            '@assets/': resolve(__dirname, 'src/assets/') + '/',
            '@redux/': resolve(__dirname, 'src/redux/') + '/',
            'virtual:pwa-register/react': resolve(__dirname, 'src/testing/__mocks__/virtual-pwa-register-react.ts'),
        },
        extensions: ['.js', '.jsx', '.ts', '.tsx']
    },
    test: {
        globals: true,
        environment: 'happy-dom',
        setupFiles: ['./src/testing/setup.ts'],
        // Only src/ holds vitest suites — scripts/rules-tests/*.test.mjs are
        // standalone Firestore emulator harnesses run via `npm run test:rules`.
        include: ['src/**/*.{test,spec}.{ts,tsx,js,jsx,mjs}'],
        coverage: {
            provider: 'v8',
            reporter: ['text', 'html', 'json'],
            thresholds: {
                lines: 85,
                functions: 85,
                branches: 85,
                statements: 85
            },
            exclude: ['src/config/**'],
        }
    }
});
