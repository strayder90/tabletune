import './emailActionEntry';
import './session';
import {StrictMode} from 'react';
import type {Root} from 'react-dom/client';
import {BrowserRouter} from 'react-router-dom';
import {createRoot} from 'react-dom/client';
import {Provider} from 'react-redux';
import {persistStore} from 'redux-persist';
import {PersistGate} from 'redux-persist/integration/react';

import PageLoader from '@modules/app/components/PageLoader';
import {preloadEntryPage} from '@modules/routes';
import {RouteHistoryProvider} from '@modules/app/components/RouteHistoryProvider';
import RoleSeedBootstrap from '@modules/permissions/components/RoleSeedBootstrap';
import {QueryProvider} from '@utils/react-query/QueryProvider';
import {store} from '@redux/store';
import {ThemeProvider} from '@utils/mui';
import {lockPageZoom, zoomsIntoFields} from '@utils/pageZoom';
import {listenForInstallation} from '@utils/installation';

import App from './App';
import '@assets/css/fonts.css';
import '@assets/css/reset.css';

// Dev-only: retire any service worker registered by an earlier dev session
// (vite-plugin-pwa devOptions.enabled was true; registerType:'prompt' +
// clientsClaim kept a stale cached bundle active, masking code changes).
// Production PWA (registerType:'prompt') is unaffected — guarded by import.meta.env.DEV.
if (import.meta.env.DEV && 'serviceWorker' in navigator) {
    void navigator.serviceWorker.getRegistrations().then((registrations) => {
        registrations.forEach((registration) => {
            void registration.unregister();
        });
    });
}

listenForInstallation();
void preloadEntryPage(window.location.pathname);
const persistor = persistStore(store);

if (zoomsIntoFields()) lockPageZoom();

const container: HTMLElement | null = document.getElementById('root');

if (!container) throw new Error('Root container not found');

const ROOT_CACHE_KEY = '__tabletuneRoot__';

const rootCacheWindow = window as unknown as Record<string, Root | undefined>;

const root: Root = rootCacheWindow[ROOT_CACHE_KEY] ?? createRoot(container);

rootCacheWindow[ROOT_CACHE_KEY] = root;

root.render(
    <StrictMode>
        <Provider store={store}>
            <QueryProvider>
                <ThemeProvider>
                    {/* With transitions React keeps the old page on the screen until the next one has loaded, without any sign of it. */}
                    <BrowserRouter useTransitions={false}>
                        <RouteHistoryProvider>
                            <RoleSeedBootstrap/>
                            <PersistGate loading={<PageLoader/>} persistor={persistor}>
                                <App/>
                            </PersistGate>
                        </RouteHistoryProvider>
                    </BrowserRouter>
                </ThemeProvider>
            </QueryProvider>
        </Provider>
    </StrictMode>
);
