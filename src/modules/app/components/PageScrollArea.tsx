import {Box, Container} from '@mui/material';
import type {SxProps, Theme} from '@mui/material';
import type {ReactNode} from 'react';

import {MOBILE_NAV_LIFT, MOBILE_NAV_LIFT_FALLBACK} from '@utils/layout/constants';

interface PageScrollAreaProps {
    children: ReactNode;
    /** Bottom padding reserve for the fixed mobile bottom nav (default true) */
    withNavReserve?: boolean;
    /** Merged into the inner Container sx — overrides defaults */
    containerSx?: SxProps<Theme>;
}

function PageScrollArea({children, withNavReserve = true, containerSx}: PageScrollAreaProps) {
    return (
        <Box
            sx={[
                {flex: 1, overflowY: 'auto', pb: {xs: withNavReserve ? MOBILE_NAV_LIFT_FALLBACK : 0, md: 0}},
                ...(withNavReserve ? [{pb: {xs: MOBILE_NAV_LIFT, md: 0}}] : []),
            ] as SxProps<Theme>}
        >
            <Container
                maxWidth='lg'
                sx={[{pb: {xs: 2, md: 3}}, ...(containerSx ? [containerSx] : [])] as SxProps<Theme>}
            >
                {children}
            </Container>
        </Box>
    );
}

export default PageScrollArea;
