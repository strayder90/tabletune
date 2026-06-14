import React from 'react';
import {Box, Typography} from '@mui/material';

import type {StatusBarProps} from '../types';

function StatusBar({cursorPosition, zoomLevel}: StatusBarProps): React.JSX.Element {
    return (
        <Box
            sx={{
                width: '100%',
                height: 28,
                bgcolor: 'background.default',
                borderTop: 1,
                borderColor: 'divider',
                display: 'flex',
                alignItems: 'center',
                px: 2,
                justifyContent: 'flex-end',
                flexShrink: 0,
            }}
            role='status'
            aria-live='polite'
            aria-label='Status bar'
            data-testid='floor-editor-statusbar'
        >
            <Typography variant='caption' color='text.disabled'>
                {cursorPosition
                    ? `x: ${cursorPosition.x}  y: ${cursorPosition.y}  |  Zoom: ${Math.round(zoomLevel * 100)}%`
                    : `Zoom: ${Math.round(zoomLevel * 100)}%`}
            </Typography>
        </Box>
    );
}

export default StatusBar;
