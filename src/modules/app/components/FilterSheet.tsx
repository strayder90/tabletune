import {useId, useState} from 'react';
import type {ReactNode} from 'react';
import {Box, IconButton, Stack, SwipeableDrawer, Typography} from '@mui/material';
import type {SxProps, Theme} from '@mui/material';
import CloseRounded from '@mui/icons-material/CloseRounded';

import {useFilterSheetSlotProps} from '@modules/app/hooks/useFilterSheetSlotProps';
import {MOBILE_NAV_LIFT, MOBILE_NAV_LIFT_FALLBACK} from '@utils/layout/constants';

interface FilterSheetProps {
    title: string;
    testId: string;
    open: boolean;
    onClose: () => void;
    closeLabel?: string;
    /** For a list with a search, also over a dialog: it keeps its full height, so that few results do not end up behind the keyboard. */
    tall?: boolean;
    children: ReactNode;
}

const bodySx = {
    bgcolor: 'backgroundSurface', p: 2, pb: MOBILE_NAV_LIFT_FALLBACK, overflowY: 'auto', minHeight: 0, flex: 1,
    display: 'flex', flexDirection: 'column', gap: 1.5,
} as const;

function noop() {}

/** Sheet that slides up with the filters of a page on phones, opened by `MobileFilterButton`. */
function FilterSheet({title, testId, open, onClose, closeLabel = 'Close filters', tall = false, children}: FilterSheetProps) {
    const titleId = useId();
    const slotProps = useFilterSheetSlotProps(testId, titleId, tall);
    // The closed sheet stays on the page to slide up. Its fields wait until somebody needs them: a date field alone takes a phone longer than a list.
    const [wasOpened, setWasOpened] = useState(open);

    if (open && !wasOpened) setWasOpened(true);

    return (
        <SwipeableDrawer anchor='bottom' disableDiscovery disableSwipeToOpen open={open} onClose={onClose} onOpen={noop} slotProps={slotProps}
            sx={tall ? {zIndex: 'modal'} : undefined}>
            <Box sx={{bgcolor: 'backgroundSurface', px: 2.5, pt: 2, pb: 2, flexShrink: 0}}>
                <Box aria-hidden sx={{width: 48, height: 5, mx: 'auto', mb: 1.5, borderRadius: 1, bgcolor: 'divider'}} />
                <Stack direction='row' sx={{justifyContent: 'space-between', alignItems: 'flex-start'}}>
                    <Typography id={titleId} variant='h6' sx={{fontWeight: 700}}>{title}</Typography>
                    <IconButton aria-label={closeLabel} onClick={onClose} sx={{color: 'text.secondary', mt: -0.5, minWidth: 44, minHeight: 44}}>
                        <CloseRounded />
                    </IconButton>
                </Stack>
            </Box>
            {/* Browsers that cannot read the second bottom space keep the first. */}
            <Box sx={[bodySx, {pb: MOBILE_NAV_LIFT}] as SxProps<Theme>}>{wasOpened && children}</Box>
        </SwipeableDrawer>
    );
}

export default FilterSheet;
