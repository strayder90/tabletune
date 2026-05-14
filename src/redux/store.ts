import {configureStore} from '@reduxjs/toolkit';
import {persistStore, type Persistor} from 'redux-persist';

import rootReducer from '@redux/rootReducer';

function createAppStore() {
    return configureStore({
        reducer: rootReducer,
        middleware: (getDefaultMiddleware) =>
            getDefaultMiddleware({
                serializableCheck: {
                    ignoredActions: ['persist/PERSIST', 'persist/REHYDRATE'],
                },
            }),
    });
}

export const store: ReturnType<typeof createAppStore> = createAppStore();

export const persistor: Persistor = persistStore(store);

// RootState and AppDispatch types
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
