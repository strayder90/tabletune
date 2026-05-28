import react from '@vitejs/plugin-react';
import {VitePWA} from 'vite-plugin-pwa';
import {defineConfig} from 'vite';
import {resolve} from 'path';
import tsconfigPaths from 'vite-tsconfig-paths';

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [
        react(),
        tsconfigPaths(),
        VitePWA({
            registerType: 'autoUpdate',
            injectRegister: 'auto',
            manifest: {
                name: 'Table Tune',
                short_name: 'TT',
                description: 'Application to make table reservations smooth experience.',
                theme_color: '#000000',
                background_color: '#ffffff',
                display: 'standalone',
                icons: [
                    {src: 'favicon.ico', type: 'image/x-icon', sizes: '48x48'},
                    {src: 'icon-72x72.png', type: 'image/png', sizes: '72x72'},
                    {src: 'icon-128x128.png', type: 'image/png', sizes: '128x128'},
                    {src: 'icon-144x144.png', type: 'image/png', sizes: '144x144'},
                    {src: 'icon-152x152.png', type: 'image/png', sizes: '152x152'},
                    {src: 'icon-192x192.png', type: 'image/png', sizes: '192x192'},
                    {src: 'icon-256x256.png', type: 'image/png', sizes: '256x256'},
                    {src: 'icon-384x384.png', type: 'image/png', sizes: '384x384'},
                    {src: 'icon-512x512.png', type: 'image/png', sizes: '512x512'}
                ],
                screenshots: [
                    {
                        src: 'screenshot-desktop1280x720.png',
                        sizes: '1280x720',
                        type: 'image/png',
                        form_factor: 'wide'
                    },
                    {
                        src: 'screenshot-mobile750x1334.png',
                        sizes: '750x1334',
                        type: 'image/png'
                    }
                ]
            },
            workbox: {
                globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
                cleanupOutdatedCaches: true,
                clientsClaim: true
            },
            devOptions: {
                enabled: true,
                navigateFallback: 'index.html',
                suppressWarnings: true,
                type: 'module'
            }
        })
    ],
    resolve: {
        alias: {
            '@': resolve(__dirname, 'src'),
            '@assets': resolve(__dirname, 'src/assets'),
            '@db': resolve(__dirname, 'DB'),
            '@modules': resolve(__dirname, 'src/modules'),
            '@appComponents': resolve(__dirname, 'src/modules/app/components'),
            '@constants': resolve(__dirname, 'src/modules/app/constants'),
            '@utils': resolve(__dirname, 'src/utils'),
            '@redux': resolve(__dirname, 'src/redux')
        }
    },
    server: {
        host: '0.0.0.0'
    }
});
