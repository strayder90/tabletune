import {useId} from 'react';
import {Box} from '@mui/material';

/** Two glowing curves in the corners. The parent needs `curvedBackgroundSx`. */
function CurvedBackdrop() {
    // The installation guide can open above a page that draws the curves too.
    const id = useId();
    const rim = id + 'rim';
    const curve = id + 'curve';

    return (
        <Box component='svg' data-testid='curved-backdrop' aria-hidden='true' viewBox='0 0 1080 650' preserveAspectRatio='none'
            sx={{position: 'absolute', inset: 0, width: '100%', height: '100%', zIndex: -1, pointerEvents: 'none', color: 'primary.main'}}>
            <defs>
                <linearGradient id={rim}>
                    <stop stopColor='currentColor' stopOpacity='.05' />
                    <stop offset='.7' stopColor='currentColor' />
                    <stop offset='1' stopColor='currentColor' stopOpacity='.15' />
                </linearGradient>
                <path id={curve} d='M-10 164 C85 83 215 112 330 -10 M580 660 C832 510 902 633 1090 425' />
            </defs>
            <g stroke={`url(#${rim})`} fill='none'>
                <use href={'#' + curve} strokeWidth='54' opacity='.45' style={{filter: 'blur(30px)'}} />
                <use href={'#' + curve} strokeWidth='1.6' />
            </g>
        </Box>
    );
}

export default CurvedBackdrop;
