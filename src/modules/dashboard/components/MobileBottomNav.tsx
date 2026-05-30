import React from 'react';
import {BottomNavigation, BottomNavigationAction, Paper} from '@mui/material';
import HomeIcon from '@mui/icons-material/Home';
import ContentPasteSearchOutlinedIcon from '@mui/icons-material/ContentPasteSearchOutlined';
import MenuOutlinedIcon from '@mui/icons-material/MenuOutlined';

import type {MobileBottomNavProps, MobileSection} from '@modules/dashboard/types';

function MobileBottomNav({value, onChange, isMenuActive = false}: MobileBottomNavProps): React.JSX.Element {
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
                value={isMenuActive ? 'menu' : value}
                onChange={(_event, newValue: MobileSection) => onChange(newValue)}
                showLabels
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
