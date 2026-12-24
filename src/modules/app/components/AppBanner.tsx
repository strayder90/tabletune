import {Alert} from '@mui/material';
import {alpha} from '@mui/material/styles';
import type {AlertProps} from '@mui/material';

interface AppBannerProps extends Omit<AlertProps, 'color' | 'severity' | 'variant'> {
    severity: 'error' | 'info' | 'success' | 'warning';
}

/** The only alert in the app. ESLint blocks MUI's own `Alert` everywhere else. */
function AppBanner({severity, sx, ...props}: AppBannerProps) {
    return (
        <Alert {...props} severity={severity} sx={[
            (theme) => {
                const accent = theme.palette[severity === 'info' ? 'primary' : severity].main;

                return {
                    borderRadius: 2,
                    backgroundColor: theme.palette.backgroundInput,
                    border: `1px solid ${alpha(accent, 0.55)}`,
                    borderLeft: `4px solid ${accent}`,
                    '& .MuiAlert-message': {
                        color: theme.palette.text.primary,
                        ...(severity === 'success' && {fontSize: '1rem', fontWeight: 600}),
                    },
                    '& .MuiAlert-icon': {color: accent},
                    '&:has(.MuiButton-contained)': {alignItems: 'center', '& .MuiAlert-action': {pt: 0}},
                    '& .MuiAlertTitle-root': {color: theme.palette.text.primary, fontWeight: 600},
                };
            },
            ...(Array.isArray(sx) ? sx : [sx]),
        ]}/>
    );
}

export default AppBanner;
