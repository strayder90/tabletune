import {useId} from 'react';
import type {ReactNode} from 'react';
import {Box, Paper, Stack, Typography} from '@mui/material';

import ErrorBanner from '@modules/app/components/ErrorBanner';
import {toLoadError} from '@utils/errors/appError';
import type {Operation} from '@utils/errors/operations';

/** Read out, but not drawn. */
export const screenReaderOnlySx = {position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap'} as const;

interface OverviewCardProps {
    title: string;
    /** Before the title. */
    mark?: ReactNode;
    /** After the title. */
    info?: ReactNode;
    /** On the other side of the title, such as a legend. Goes below it where there is no room. */
    action?: ReactNode;
    children: ReactNode;
}

/** One part of the Overview, with its heading. */
export function OverviewCard({title, mark, info, action, children}: OverviewCardProps) {
    const titleId = useId();

    return (
        <Paper
            component='section'
            aria-labelledby={titleId}
            elevation={0}
            sx={{
                // Holds the texts that are only read out. Without it they would make the page itself longer than the screen.
                position: 'relative', display: 'flex', flexDirection: 'column', minWidth: 0, p: {xs: 1.75, md: 2.5}, borderRadius: '16px', border: 1, borderColor: 'borderPrimary',
                bgcolor: 'backgroundSurface', backgroundImage: 'none',
            }}
        >
            <Stack direction='row' useFlexGap sx={{flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 2, rowGap: 0.5, mb: 1.5, minHeight: 32}}>
                <Stack direction='row' spacing={1} sx={{alignItems: 'center'}}>
                    {mark}
                    <Typography id={titleId} component='h2' sx={{fontSize: {xs: '1rem', md: '1.0625rem'}, fontWeight: 700}}>{title}</Typography>
                    {info}
                </Stack>
                {action}
            </Stack>
            <Box sx={{flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column'}}>{children}</Box>
        </Paper>
    );
}

/** In place of what could not be loaded. The other parts of the page go on. */
export function OverviewFailure({error, operation, onRetry}: {error: unknown; operation: Operation; onRetry: () => void}) {
    const shown = toLoadError(error, operation);

    return shown && <ErrorBanner error={shown} action={{label: 'Try again', onClick: onRetry}} />;
}
