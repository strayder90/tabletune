import {configureStore} from '@reduxjs/toolkit';

import rootReducer from '@redux/rootReducer';

export function createAppStore() {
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

// RootState and AppDispatch types
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
