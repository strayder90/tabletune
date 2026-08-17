/* global process */
import {defineConfig} from 'vitest/config';
import {resolve} from 'node:path';

const root = process.cwd();

export default defineConfig({
  resolve: {
    alias: {
      '@': resolve(root, 'src') + '/',
      '@modules/': resolve(root, 'src/modules') + '/',
      '@appComponents/': resolve(root, 'src/modules/app/components') + '/',
      '@constants/': resolve(root, 'src/modules/app/constants') + '/',
      '@utils/': resolve(root, 'src/utils') + '/',
      '@assets/': resolve(root, 'src/assets') + '/',
      '@redux/': resolve(root, 'src/redux') + '/',
      'virtual:pwa-register/react': resolve(root, 'src/testing/__mocks__/virtual-pwa-register-react.ts'),
    },
    extensions: ['.js', '.jsx', '.ts', '.tsx'],
  },
  test: {
    globals: true,
    environment: 'happy-dom',
    setupFiles: [resolve(root, 'src/testing/setup.ts')],
    root,
  },
});
