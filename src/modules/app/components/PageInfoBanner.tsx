import type {ReactNode} from 'react';
import {Alert} from '@mui/material';
import InfoOutlined from '@mui/icons-material/InfoOutlined';

export default function PageInfoBanner({children, spaced = false}: {children: ReactNode; spaced?: boolean}) {
    return (
        <Alert severity='info' icon={<InfoOutlined />} sx={(theme) => ({
            ...(spaced && {mt: 2}),
            borderRadius: 2,
            backgroundColor: theme.palette.backgroundInput,
            border: `1px solid ${theme.palette.borderPrimary}`,
            borderLeft: `4px solid ${theme.palette.primary.main}`,
            '& .MuiAlert-message': {color: theme.palette.text.primary},
            '& .MuiAlert-icon': {color: theme.palette.primary.main},
            '& .MuiAlertTitle-root': {color: theme.palette.text.primary, fontWeight: 600},
        })}>
            {children}
        </Alert>
    );
}
