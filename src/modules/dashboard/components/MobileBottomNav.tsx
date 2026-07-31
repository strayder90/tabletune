import React from 'react';
import {BottomNavigation, BottomNavigationAction, Paper} from '@mui/material';
import HomeIcon from '@mui/icons-material/Home';
import ContentPasteSearchOutlinedIcon from '@mui/icons-material/ContentPasteSearchOutlined';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import MenuOutlinedIcon from '@mui/icons-material/MenuOutlined';

import type {MobileBottomNavProps, MobileSection} from '@modules/dashboard/types';

function MobileBottomNav({value, onChange, isMenuActive}: MobileBottomNavProps): React.JSX.Element {
    // When drawer is open, mark the Menu tab as selected (matches drawer toggle state)
    const effectiveValue = isMenuActive ? 'menu' : value;

    return (
        <Paper
            elevation={8}
            sx={{
                position: 'fixed',
                bottom: 0,
                left: 0,
                right: 0,
                zIndex: 1400,
                display: {xs: 'block', sm: 'none'},
                borderRadius: 0,
            }}
        >
            <BottomNavigation
                value={effectiveValue}
                onChange={(_event, newValue: MobileSection) => onChange(newValue)}
                showLabels
                sx={{
                    // Keep label size identical for selected and unselected states
                    '& .MuiBottomNavigationAction-label': {
                        fontSize: '0.7rem',
                        transition: 'none',
                    },
                    '& .MuiBottomNavigationAction-root.Mui-selected .MuiBottomNavigationAction-label': {
                        fontSize: '0.7rem',
                    },
                }}
            >
                <BottomNavigationAction
                    value='overview'
                    icon={<HomeIcon />}
                    label='Overview'
                    sx={{
                        '&.Mui-selected': {
                            color: 'beige.main',
                        },
                    }}
                />
                <BottomNavigationAction
                    value='events'
                    icon={<ContentPasteSearchOutlinedIcon />}
                    label='Events'
                    sx={{
                        '&.Mui-selected': {
                            color: 'beige.main',
                        },
                    }}
                />
                <BottomNavigationAction
                    value='reservations'
                    icon={<CalendarMonthOutlinedIcon />}
                    label='Reservations'
                    sx={{
                        '&.Mui-selected': {
                            color: 'beige.main',
                        },
                    }}
                />
                <BottomNavigationAction
                    value='menu'
                    icon={<MenuOutlinedIcon />}
                    label='Menu'
                    sx={{
                        '&.Mui-selected': {
                            color: 'beige.main',
                        },
                    }}
                />
            </BottomNavigation>
        </Paper>
    );
}

export default MobileBottomNav;
