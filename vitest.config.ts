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
            '@db/': resolve(__dirname, 'DB/') + '/',
            'virtual:pwa-register/react': resolve(__dirname, 'src/testing/__mocks__/virtual-pwa-register-react.ts'),
        },
        extensions: ['.js', '.jsx', '.ts', '.tsx']
    },
    test: {
        globals: true,
        environment: 'happy-dom',
        setupFiles: ['./src/testing/setup.ts'],
        coverage: {
            provider: 'v8',
            reporter: ['text', 'html', 'json'],
            thresholds: {
                lines: 90,
                functions: 90,
                branches: 90,
                statements: 90
            },
            exclude: ['src/config/**'],
        }
    }
});
