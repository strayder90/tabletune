import type {ReactNode} from 'react';
import {Badge, BottomNavigation, BottomNavigationAction, Paper} from '@mui/material';
import {alpha} from '@mui/material/styles';
import type {SxProps, Theme} from '@mui/material/styles';

import {useCompactMobileNav} from '@modules/dashboard/hooks/useCompactMobileNav';
import {MOBILE_NAV_HEIGHT} from '@utils/layout/constants';

interface BottomBarItem<Value extends string> {
    value: Value;
    label: string;
    icon: ReactNode;
    /** How many entries wait there. Nothing is shown for none. */
    count?: number;
}

interface BottomBarProps<Value extends string> {
    items: readonly BottomBarItem<Value>[];
    /** `null` when the page belongs to none of them. */
    value: Value | null;
    onChange: (value: Value) => void;
    /** The bar keeps its full size while the sidebar is open. */
    isMenuOpen: boolean;
}

const actionSx: SxProps<Theme> = {
    position: 'relative',
    minWidth: 0,
    color: 'text.secondary',
    '& + &::before': {
        content: '""', position: 'absolute', left: 0, top: '26%', bottom: '26%', width: '1px', bgcolor: 'borderPrimary',
    },
    '&.Mui-selected': {color: 'beige.main'},
    '&.Mui-selected::after': {
        // Short and centred, so that the round corners of the bar never cut it off.
        content: '""', position: 'absolute', left: 'calc(50% - 12px)', width: 24, bottom: 5, height: 3,
        borderRadius: '3px', background: ({palette}: Theme) => palette.gradientGold,
    },
};

/** The floating bar at the bottom of a phone. Which pages it offers is up to the caller. */
function BottomBar<Value extends string>({items, value, onChange, isMenuOpen}: BottomBarProps<Value>) {
    const compact = useCompactMobileNav(isMenuOpen);

    return (
        <Paper
            elevation={0}
            sx={{
                position: 'fixed',
                bottom: 0,
                left: 0,
                right: 0,
                zIndex: 1400,
                display: {xs: 'block', sm: 'none'},
                // Pages reserve exactly this height; the panel floats inside it, and the page shows around it.
                height: MOBILE_NAV_HEIGHT,
                background: 'none',
                pointerEvents: 'none',
            }}
        >
            <BottomNavigation
                data-compact={compact}
                value={value}
                onChange={(_event, newValue: Value) => onChange(newValue)}
                sx={({palette}) => ({
                    height: compact ? 48 : 56,
                    mx: compact ? '15%' : 1.5,
                    // Keeps the distance to the bottom of the screen the same in both sizes.
                    transform: compact ? 'translateY(8px)' : 'none',
                    '& .MuiSvgIcon-root': {fontSize: compact ? 22 : 26},
                    '@media (prefers-reduced-motion: no-preference)': {
                        transition: 'height 220ms ease, margin 220ms ease, transform 220ms ease, border-radius 220ms ease',
                        '& .MuiSvgIcon-root': {transition: 'font-size 220ms ease'},
                    },
                    overflow: 'hidden',
                    pointerEvents: 'auto',
                    borderRadius: compact ? '24px' : '20px',
                    border: `1px solid ${palette.borderPrimary}`,
                    background: `linear-gradient(180deg, ${alpha(palette.backgroundSurfaceLight, 0.8)}, ${alpha(palette.backgroundSurface, 0.8)})`,
                    // What scrolls behind the bar must not disturb its icons.
                    backdropFilter: 'blur(12px)',
                })}
            >
                {items.map(({value: itemValue, label, icon, count = 0}) => (
                    <BottomNavigationAction
                        key={itemValue}
                        value={itemValue}
                        icon={count > 0 ? <Badge badgeContent={count} color='error'>{icon}</Badge> : icon}
                        aria-label={count > 0 ? `${label}, ${count} open` : label}
                        sx={actionSx}
                    />
                ))}
            </BottomNavigation>
        </Paper>
    );
}

export default BottomBar;
