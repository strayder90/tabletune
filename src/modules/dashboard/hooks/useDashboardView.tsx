import React from 'react';
import {createContext, useCallback, useContext, useMemo, useState} from 'react';

import type {DashboardViewContextType, MobileSection} from '@modules/dashboard/types';

const DashboardViewContext = createContext<DashboardViewContextType | undefined>(undefined);

function DashboardViewProvider({children}: {children: React.ReactNode}): React.JSX.Element {
    const [mobileSection, setMobileSectionState] = useState<MobileSection>('overview');

    const setMobileSection = useCallback((section: MobileSection) => setMobileSectionState(section), []);

    const value = useMemo<DashboardViewContextType>(() => ({
        mobileSection,
        setMobileSection,
    }), [mobileSection, setMobileSection]);

    return (
        <DashboardViewContext.Provider value={value}>
            {children}
        </DashboardViewContext.Provider>
    );
}

function useDashboardView(): DashboardViewContextType {
    const context = useContext(DashboardViewContext);

    if (!context) {
        throw new Error('useDashboardView must be used within a DashboardViewProvider');
    }

    return context;
}

export {DashboardViewProvider, useDashboardView};
