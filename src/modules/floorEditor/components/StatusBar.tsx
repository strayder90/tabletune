import React from 'react';
import {Box, Typography, Switch, FormControlLabel, Tooltip} from '@mui/material';
import {LayersOutlined, TableRestaurantOutlined} from '@mui/icons-material';

import type {StatusBarProps} from '@modules/floorEditor/types';

function StatusBar({cursorPosition, zoomPercent, tableCount, floorName, snap, onSnapChange}: StatusBarProps): React.JSX.Element {
    return (
        <Box
            sx={{
                width: '100%',
                minHeight: 46, flexWrap: 'wrap', gap: 1.5, minWidth: 0, gridArea: 'footer',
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
            {tableCount !== undefined && <>
                <TableRestaurantOutlined fontSize='small'/>
                <Typography noWrap variant='body2'>{tableCount} {tableCount === 1 ? 'table' : 'tables'}</Typography>
                <LayersOutlined fontSize='small' sx={{ml: 0.5}}/>
                <Typography noWrap variant='body2' sx={{mr: 'auto'}}>{floorName}</Typography>
            </>}
            <Typography variant='caption' color='text.secondary' sx={{display: tableCount === undefined ? 'block' : {xs: 'none', xl: 'block'}}}>
                {cursorPosition
                    ? `x: ${cursorPosition.x}  y: ${cursorPosition.y}  |  Zoom: ${zoomPercent}%`
                    : `Zoom: ${zoomPercent}%`}
            </Typography>
            {onSnapChange && <Tooltip title='When on, objects snap to grid lines as you place or move them.' describeChild arrow>
                <FormControlLabel labelPlacement='start' label='Snap to grid'
                    sx={{m: 0, gap: 1, whiteSpace: 'nowrap', '& .MuiTypography-root': {fontSize: 13}}}
                    control={<Switch size='small' checked={snap} slotProps={{input: {'aria-label': 'Snap to grid'}}}
                        onChange={(e) => onSnapChange(e.target.checked)}/>}/>
            </Tooltip>}
        </Box>
    );
}

export default StatusBar;
