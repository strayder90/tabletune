import {useMemo} from 'react';
import {useTheme} from '@mui/material/styles';

/** Keep Drawer paper props stable while users type in the filter sheet. */
export function useFilterSheetSlotProps(testId: string, titleId: string) {
    const theme = useTheme();

    return useMemo(() => ({
        paper: {
            'data-testid': testId,
            'aria-labelledby': titleId,
            sx: {
                borderTopLeftRadius: 20,
                borderTopRightRadius: 20,
                backgroundColor: 'backgroundApp',
                borderTop: '1px solid',
                borderColor: 'divider',
                boxShadow: theme.shadows[24],
                maxHeight: 'min(92dvh, calc(100dvh - 12px))',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
            },
        },
    }), [testId, titleId, theme.shadows]);
}
