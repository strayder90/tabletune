import type {ReactNode} from 'react';
import {Button, IconButton, Stack, Tooltip, Typography} from '@mui/material';
import OpenInFullRounded from '@mui/icons-material/OpenInFullRounded';

import ExpandingSearch from '@modules/app/components/ExpandingSearch';
import SearchInput from '@modules/app/components/SearchInput';
import {roundIconButtonSx} from '@utils/mui/roundIconButtonSx';

const openButtonSx = {
    color: 'common.white',
    background: 'linear-gradient(135deg, #5B8CFF 0%, #7C5CFC 100%)',
    boxShadow: '0 4px 16px rgba(91, 140, 255, 0.25)',
    '&:hover': {
        background: 'linear-gradient(135deg, #4A7AE8 0%, #6B4BEB 100%)',
        boxShadow: '0 6px 20px rgba(91, 140, 255, 0.35)',
    },
};

interface FloorPreviewHeaderProps {
    /** One row with everything in it. Otherwise the search hides behind its icon and the floor switch gets a row of its own. */
    isWide: boolean;
    /** Left out when there is nothing to search. */
    search?: {value: string; onChange: (value: string) => void; placeholder: string};
    floorSwitch?: ReactNode;
    onOpenFloor?: () => void;
}

function FloorPreviewHeader({isWide, search, floorSwitch, onOpenFloor}: FloorPreviewHeaderProps) {
    const title = (
        <Typography variant='subtitle1' noWrap sx={{color: 'text.primary', fontWeight: 600, minWidth: 0, flex: isWide ? 'none' : 1}}>
            {'FLOOR PREVIEW'}
        </Typography>
    );

    if (isWide) {
        return (
            <Stack direction='row' sx={{alignItems: 'center', justifyContent: 'space-between', gap: 1.5}}>
                {title}
                {search && <SearchInput snug {...search} sx={{flex: 1, minWidth: 0, maxWidth: 320, ml: 'auto'}} />}
                {floorSwitch}
                {onOpenFloor && (
                    <Button
                        variant='contained'
                        startIcon={<OpenInFullRounded />}
                        onClick={onOpenFloor}
                        sx={{...openButtonSx, minHeight: 44, px: 2.5, flexShrink: 0, whiteSpace: 'nowrap', fontWeight: 600, borderRadius: 1.5, textTransform: 'none'}}
                    >
                        {'Open Floor Map'}
                    </Button>
                )}
            </Stack>
        );
    }

    return (
        <Stack spacing={1.5}>
            <Stack direction='row' sx={{alignItems: 'center', gap: 1, minHeight: 44}}>
                {search ? <ExpandingSearch {...search} label='Search the floor' slidesOver={title} /> : title}
                {onOpenFloor && (
                    <Tooltip title='Open Floor Map'>
                        <IconButton aria-label='Open Floor Map' onClick={onOpenFloor} sx={{...roundIconButtonSx, ...openButtonSx, border: 0}}>
                            <OpenInFullRounded sx={{fontSize: 20}} />
                        </IconButton>
                    </Tooltip>
                )}
            </Stack>
            {floorSwitch}
        </Stack>
    );
}

export default FloorPreviewHeader;
