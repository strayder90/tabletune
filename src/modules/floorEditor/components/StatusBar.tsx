import React from 'react';
import {Box, Button, Typography, Switch, FormControlLabel, Tooltip} from '@mui/material';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import {LayersOutlined, TableRestaurantOutlined} from '@mui/icons-material';

import type {StatusBarProps} from '@modules/floorEditor/types';

function StatusBar({cursorPosition, zoomPercent, tableCount, floorName, snap, onSnapChange, levels}: StatusBarProps): React.JSX.Element {
    const destination = levels?.level === 1 ? 2 : 1;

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
            {levels && <Button variant='contained' size='small' startIcon={<LayersOutlined/>} endIcon={<ChevronRightRounded/>}
                onClick={() => levels.onChange(destination)} sx={{textTransform: 'none', borderRadius: 6, minHeight: {xs: 44, md: 0}, whiteSpace: 'nowrap',
                    background: 'linear-gradient(110deg,#5B8CFF,#805AF4)'}}>Go to floor {destination}</Button>}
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
