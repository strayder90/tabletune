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
