import react from '@vitejs/plugin-react';
import {VitePWA} from 'vite-plugin-pwa';
import {defineConfig} from 'vite';
import {resolve} from 'path';

// https://vitejs.dev/config/
export default defineConfig({
    // The local emulator stack must never load the normal Firebase .env files.
    ...(process.env.VITE_USE_FIREBASE_EMULATORS === 'true' ? {envDir: false} : {}),
    plugins: [
        react(),
        {
            name: 'fast-start',
            apply: 'build',
            transformIndexHtml(html, {bundle}) {
                // Firebase starts to check the login while the rest of the app still loads.
                const tags = Object.values(bundle ?? {})
                    .filter(chunk => chunk.type === 'chunk' && (chunk.name === 'auth' || chunk.name === 'session'))
                    .map(chunk => ({
                        tag: 'script', injectTo: 'head-prepend' as const,
                        attrs: {type: 'module', async: true, crossorigin: true, src: '/' + chunk.fileName},
                    }));
                // A stylesheet in the head holds back the first picture. The start screen has its own styles, only the app needs this one.
                const stylesheets = html.match(/<link rel="stylesheet"[^>]*>/g) ?? [];
                const withoutThem = stylesheets.reduce((rest, link) => rest.replace(link, ''), html);

                return {html: withoutThem.replace('</body>', `${stylesheets.join('')}</body>`), tags};
            },
        },
        VitePWA({
            // The end-to-end tests run a built app. A service worker would answer requests in their place.
            disable: process.env.VITE_USE_FIREBASE_EMULATORS === 'true',
            registerType: 'prompt',
            injectRegister: 'auto',
            includeManifestIcons: false,
            manifest: {
                name: 'Table Tune',
                short_name: 'Table Tune',
                start_url: '/',
                description: 'Application to make table reservations smooth experience.',
                theme_color: '#000000',
                // The edge of the icon, which stands on it while the installed app opens.
                background_color: '#06080F',
                display: 'standalone',
                icons: [
                    {src: 'favicon.ico', type: 'image/x-icon', sizes: '16x16 32x32 48x48'},
                    {src: 'icon-72x72.png', type: 'image/png', sizes: '72x72'},
                    {src: 'icon-128x128.png', type: 'image/png', sizes: '128x128'},
                    {src: 'icon-144x144.png', type: 'image/png', sizes: '144x144'},
                    {src: 'icon-152x152.png', type: 'image/png', sizes: '152x152'},
                    {src: 'icon-192x192.png', type: 'image/png', sizes: '192x192'},
                    {src: 'icon-256x256.png', type: 'image/png', sizes: '256x256'},
                    {src: 'icon-384x384.png', type: 'image/png', sizes: '384x384'},
                    {src: 'icon-512x512.png', type: 'image/png', sizes: '512x512'},
                    // Android cuts these into the shape of its other icons. The logo keeps clear of the edges.
                    {src: 'icon-192x192.png', type: 'image/png', sizes: '192x192', purpose: 'maskable'},
                    {src: 'icon-512x512.png', type: 'image/png', sizes: '512x512', purpose: 'maskable'}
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
                globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
                // Only the phone itself needs the pictures, when it installs the app, and Cyrillic names are rare.
                globIgnores: ['screenshot-*.png', 'icon-*.png', '**/roboto-cyrillic-*.woff2'],
                cleanupOutdatedCaches: true,
                clientsClaim: true,
                maximumFileSizeToCacheInBytes: 4 * 1024 * 1024 // 4 MiB (default is 2 MiB)
            },
            devOptions: {
                // Dev SW disabled: it served stale cached bundles (registerType:'prompt'
                // never auto-activates a new SW), so visual fixes appeared not to apply.
                // Dev must always serve the working tree. Production PWA unchanged.
                enabled: false
            }
        })
    ],
    resolve: {
        tsconfigPaths: true,
        alias: {
            '@': resolve(import.meta.dirname, 'src'),
            '@assets': resolve(import.meta.dirname, 'src/assets'),
            '@modules': resolve(import.meta.dirname, 'src/modules'),
            '@appComponents': resolve(import.meta.dirname, 'src/modules/app/components'),
            '@constants': resolve(import.meta.dirname, 'src/modules/app/constants'),
            '@utils': resolve(import.meta.dirname, 'src/utils'),
            '@redux': resolve(import.meta.dirname, 'src/redux'),
            // Firestore brings a whole engine for regular expressions, for a kind of query that this app does not use.
            're2js': resolve(import.meta.dirname, 'src/firebase/re2js.ts')
        }
    },
    build: {
        rolldownOptions: {
            output: {
                codeSplitting: {
                    groups: [
                        {name: 'react', test: /[\\/]node_modules[\\/]react[\\/]/},
                        {name: 'auth', test: /[\\/]src[\\/]firebase[\\/]authClient\.ts$/},
                        {
                            name: 'vendor',
                            test: /[\\/]node_modules[\\/](react-dom|react-router-dom)[\\/]/,
                        },
                        // Before the group below, which is part of the start: this one is fetched after it, see services/speedReports.ts.
                        {name: 'speed', test: /[\\/]node_modules[\\/](firebase[\\/]performance|@firebase[\\/](performance|installations|remote-config))[\\/]/},
                        {
                            name: 'firebase',
                            test: /[\\/]node_modules[\\/]firebase[\\/]/,
                        },
                        {
                            name: 'redux',
                            test: /[\\/]node_modules[\\/](@reduxjs|react-redux)[\\/]/,
                        },
                        // Group static dependencies by entry point. A single MUI group
                        // would pull calendars, charts and editor controls into startup.
                        {name: 'session', test: /[\\/]src[\\/]session\.ts$/},
                        {name: 'shell', test: /[\\/]src[\\/]main\.tsx$/},
                        {name: 'validation', test: /[\\/]node_modules[\\/]zod[\\/]/},
                        {name: 'venues', test: /[\\/]pages[\\/]VenuesPage\.tsx$/},
                        {name: 'dashboard', test: /[\\/]pages[\\/]Dashboard\.tsx$/},
                    ],
                },
            },
        },
    },
    server: {
        host: '0.0.0.0',
        // Reports hold HTML files, and a new one would reload every open page of the app.
        watch: {ignored: ['**/.playwright/**', '**/coverage/**']}
    }
});
