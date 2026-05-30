import React from 'react';
import {createContext, useCallback, useContext, useMemo, useState} from 'react';

import type {DrawerContextType} from '@modules/dashboard/types';

const DrawerContext = createContext<DrawerContextType | undefined>(undefined);

function DrawerContextProvider({children}: {children: React.ReactNode}): React.JSX.Element {
    const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);

    const openDrawer = useCallback(() => setIsDrawerOpen(true), []);
    const closeDrawer = useCallback(() => setIsDrawerOpen(false), []);
    const toggleDrawer = useCallback(() => setIsDrawerOpen((prev) => !prev), []);

    const value = useMemo<DrawerContextType>(() => ({
        isDrawerOpen,
        openDrawer,
        closeDrawer,
        toggleDrawer,
    }), [isDrawerOpen, openDrawer, closeDrawer, toggleDrawer]);

    return (
        <DrawerContext.Provider value={value}>
            {children}
        </DrawerContext.Provider>
    );
}

function useDrawer(): DrawerContextType {
    const context = useContext(DrawerContext);

    if (!context) {
        throw new Error('useDrawer must be used within a DrawerContextProvider');
    }

    return context;
}

export {DrawerContextProvider, useDrawer};
