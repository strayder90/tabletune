import type {ReactNode} from 'react';
import {Box} from '@mui/material';

interface CountedHelperTextProps {
    length: number;
    maximum: number;
    /** The hint, or what is wrong. */
    children: ReactNode;
}

/** The line under a long text, with the number of characters on the right. */
function CountedHelperText({length, maximum, children}: CountedHelperTextProps) {
    return (
        <Box component='span' sx={{display: 'flex', justifyContent: 'space-between', gap: 2}}>
            <span>{children}</span>
            <Box component='span' sx={{whiteSpace: 'nowrap'}}>{length} / {maximum}</Box>
        </Box>
    );
}

export default CountedHelperText;
