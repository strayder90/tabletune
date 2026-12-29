import React from 'react';
import {Tab, Tabs} from '@mui/material';
import Groups from '@mui/icons-material/Groups';
import Security from '@mui/icons-material/Security';

import type {PermissionsTab, PermissionsTabsProps} from '@/modules/permissions/types';

const TAB_OPTIONS: {value: PermissionsTab; label: string; icon: React.JSX.Element}[] = [
    {value: 'roles', label: 'Roles', icon: <Groups sx={{fontSize: 16}} />},
    {value: 'permissions', label: 'Permissions', icon: <Security sx={{fontSize: 16}} />},
];

/**
 * Roles / Permissions view switcher — mirrors the ReservationTabs pattern
 * (scrollable, compact 36px height, primary indicator).
 */
function PermissionsTabs({value, onChange}: PermissionsTabsProps): React.JSX.Element {
    const currentIndex = TAB_OPTIONS.findIndex((tab) => tab.value === value);

    const handleChange = (_event: React.SyntheticEvent, newIndex: number): void => {
        onChange(TAB_OPTIONS[newIndex].value);
    };

    return (
        <Tabs
            value={currentIndex}
            onChange={handleChange}
            variant='scrollable'
            scrollButtons='auto'
            allowScrollButtonsMobile
            textColor='primary'
            indicatorColor='primary'
            aria-label='Roles and permissions tabs'
            sx={{
                minHeight: 36,
                '& .MuiTab-root': {
                    textTransform: 'none',
                    fontWeight: 600,
                    fontSize: '0.85rem',
                    minHeight: 36,
                    py: 0.5,
                    px: 2,
                },
                '& .MuiTabs-scrollButtons': {
                    width: 24,
                    color: ({palette}) => palette.mode === 'light' ? palette.text.secondary : 'rgba(255,255,255,0.3)',
                    '&.Mui-disabled': {
                        opacity: 0,
                        width: 0,
                        overflow: 'hidden',
                    },
                },
            }}
        >
            {TAB_OPTIONS.map((tab) => (
                <Tab key={tab.value} label={tab.label} icon={tab.icon} iconPosition='start' />
            ))}
        </Tabs>
    );
}

export default PermissionsTabs;
