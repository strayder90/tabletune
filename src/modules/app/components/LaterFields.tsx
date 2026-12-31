import type {ReactNode} from 'react';
import {Box, Stack} from '@mui/material';

import {useHasAppeared} from '@/hooks/useHasAppeared';

/** One row of fields and the space under it: icon and label (26px), input (44px) and gap (12px). */
const ROW_HEIGHT = 82;
/** The label of the notes and an input of two lines. */
const NOTES_HEIGHT = 89;

interface LaterFieldsProps {
    /** Rows of fields before the notes. Their space is kept free, so that nothing moves when they appear. */
    rows: number;
    children: ReactNode;
}

/**
 * The lower part of a long form, down to its notes. It follows right after the dialog has appeared.
 * Date and time fields are by far the slowest to build, and on a phone the dialog would only open once all of them are done.
 */
function LaterFields({rows, children}: LaterFieldsProps) {
    const hasAppeared = useHasAppeared();

    return hasAppeared ? <Stack spacing={1.5}>{children}</Stack> : <Box sx={{height: rows * ROW_HEIGHT + NOTES_HEIGHT, flexShrink: 0}} />;
}

export default LaterFields;
