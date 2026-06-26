import React from 'react';
import {Box, Button} from '@mui/material';

import type {SegmentedTabsProps} from '@modules/events/types';

function SegmentedTabs({tabs, value, onChange}: SegmentedTabsProps): React.JSX.Element {
    return (
        <Box
            sx={(theme) => ({
                display: 'flex',
                flexDirection: 'row',
                width: '100%',
                backgroundColor: theme.palette.backgroundSurface,
                border: `1px solid ${theme.palette.borderPrimary}`,
                borderRadius: {xs: '10px', md: '14px'},
                padding: {xs: '3px', md: '4px'},
                gap: '3px',
            })}
            role='tablist'
        >
            {tabs.map((tab) => {
                const isSelected = tab.value === value;

                return (
                    <Button
                        key={tab.value}
                        role='tab'
                        aria-selected={isSelected}
                        onClick={() => onChange(tab.value)}
                        disableRipple={false}
                        sx={(theme) => ({
                            flex: 1,
                            borderRadius: {xs: '8px', md: '10px'},
                            padding: {xs: '6px 8px', md: '8px 12px'},
                            textTransform: 'none',
                            fontWeight: isSelected ? 600 : 400,
                            fontSize: {xs: '12px', md: '13px'},
                            lineHeight: {xs: '16px', md: '18px'},
                            color: isSelected ? theme.palette.text.primary : theme.palette.text.secondary,
                            backgroundColor: isSelected ? theme.palette.primary.main : 'transparent',
                            backgroundImage: isSelected ? theme.palette.gradientPrimary : 'none',
                            transition: 'all 200ms ease',
                            '&:hover': {
                                backgroundColor: isSelected
                                    ? theme.palette.primary.main
                                    : theme.palette.backgroundSurfaceLight,
                                backgroundImage: isSelected ? theme.palette.gradientPrimary : 'none',
                            },
                            minHeight: {xs: '36px', md: '44px'},
                        })}
                    >
                        {tab.label}
                    </Button>
                );
            })}
        </Box>
    );
}

export default SegmentedTabs;
