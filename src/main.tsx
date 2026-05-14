import React, {StrictMode, useEffect} from 'react';
import type {Root} from 'react-dom/client';
import {BrowserRouter} from 'react-router-dom';
import {createRoot} from 'react-dom/client';
import {Provider} from 'react-redux';
import type {ReactElement} from 'react';
import {PersistGate} from 'redux-persist/integration/react';

import {initializeAuthState, teardownAuthStateListener} from '@redux/authentication/authenticationActions';
import {useAppDispatch} from '@redux/hooks';
import {persistor, store} from '@redux/store';

import {App} from './App';
import '@assets/css/reset.css';
import '@sass/style.scss';

const container: HTMLElement | null = document.getElementById('root');

if (!container) throw new Error('Root container not found');

const ROOT_CACHE_KEY = '__tabletuneRoot__';

type RootCacheWindow = Window & {
    [ROOT_CACHE_KEY]?: Root;
};

const rootCacheWindow: RootCacheWindow = window as RootCacheWindow;

const root: Root = rootCacheWindow[ROOT_CACHE_KEY] ?? createRoot(container);

rootCacheWindow[ROOT_CACHE_KEY] = root;

function AuthStateListener(): ReactElement | null {
    const dispatch: ReturnType<typeof useAppDispatch> = useAppDispatch();

    useEffect(() => {
        void dispatch(initializeAuthState());

        return () => {
            teardownAuthStateListener();
        };
    }, [dispatch]);

    return null;
}

root.render(
    <StrictMode>
        <Provider store={store}>
            <PersistGate loading={null} persistor={persistor}>
                <AuthStateListener/>
                <BrowserRouter>
                    <App/>
                </BrowserRouter>
            </PersistGate>
        </Provider>
    </StrictMode>
);
