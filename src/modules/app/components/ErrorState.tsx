import React, {useState, useEffect} from 'react';
import {
    Box,
    Button,
    Typography,
} from '@mui/material';
import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import RefreshOutlined from '@mui/icons-material/RefreshOutlined';
import ArrowBackOutlined from '@mui/icons-material/ArrowBackOutlined';
import {alpha} from '@mui/material/styles';
import type {SxProps, Theme} from '@mui/material/styles';

import ErrorDetails from '@modules/app/components/ErrorDetails';
import {useShowsError} from '@modules/app/hooks/shownErrors';
import type {ErrorStateProps} from '@modules/app/types';

const DEFAULT_TITLE = 'Something went wrong';
const DEFAULT_DESCRIPTION =
    "We couldn't load your data right now. This may be a temporary issue. Please try again in a moment.";

const mainButtonSx: SxProps<Theme> = {
    minHeight: 44,
    fontWeight: 600,
    borderRadius: 1.5,
    px: 3,
    py: 1,
    textTransform: 'none',
    background: (theme) => theme.palette.gradientPrimary,
    boxShadow: (theme) => theme.shadows[4],
    '&:hover': {
        boxShadow: (theme) => theme.shadows[8],
    },
};

function ErrorState({
    error,
    title = error?.title ?? DEFAULT_TITLE,
    description = error?.message ?? DEFAULT_DESCRIPTION,
    onRetry,
    primaryAction,
    secondaryAction,
    icon,
}: ErrorStateProps): React.JSX.Element {
    const [visible, setVisible] = useState(false);
    const isWarning = error?.severity === 'warning';

    useShowsError(error);

    // Fade-in on mount
    useEffect(() => {
        const id = requestAnimationFrame(() => setVisible(true));

        return () => cancelAnimationFrame(id);
    }, []);

    return (
        <Box
            sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flex: 1,
                px: 2,
                py: {xs: 4, md: 6},
                opacity: visible ? 1 : 0,
                transform: visible ? 'translateY(0)' : 'translateY(8px)',
                transition: 'opacity 400ms ease, transform 400ms ease',
                '@media (prefers-reduced-motion: reduce)': {transition: 'none', transform: 'none'},
            }}
        >
            <Box
                sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    maxWidth: 480,
                    gap: {xs: 2.5, md: 3},
                }}
            >
                {/* Icon */}
                <Box
                    sx={(theme) => ({
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: {xs: 72, md: 88},
                        height: {xs: 72, md: 88},
                        borderRadius: '50%',
                        backgroundColor: alpha(theme.palette[isWarning ? 'warning' : 'error'].main, 0.08),
                        color: theme.palette[isWarning ? 'warning' : 'error'].main,
                    })}
                >
                    {icon ?? (
                        <ErrorOutlineOutlined sx={{fontSize: {xs: 36, md: 44}}} />
                    )}
                </Box>

                {/* Title */}
                <Typography
                    variant='h5'
                    sx={{
                        fontWeight: 700,
                        fontSize: {xs: '1.2rem', md: '1.4rem'},
                        letterSpacing: '-0.02em',
                        color: 'text.primary',
                    }}
                >
                    {title}
                </Typography>

                {/* Description */}
                <Typography
                    variant='body2'
                    sx={{
                        color: 'text.secondary',
                        fontSize: {xs: '0.875rem', md: '0.95rem'},
                        lineHeight: 1.6,
                        maxWidth: 420,
                    }}
                >
                    {description}
                </Typography>

                {/* Action buttons */}
                <Box
                    sx={{
                        display: 'flex',
                        flexDirection: {xs: 'column', sm: 'row'},
                        gap: 1.5,
                        mt: 1,
                        width: {xs: '100%', sm: 'auto'},
                    }}
                >
                    {onRetry && (
                        <Button
                            variant='contained'
                            startIcon={<RefreshOutlined />}
                            onClick={onRetry}
                            sx={mainButtonSx}
                        >
                            Retry
                        </Button>
                    )}

                    {primaryAction && (
                        <Button
                            variant='contained'
                            onClick={primaryAction.onClick}
                            sx={mainButtonSx}
                        >
                            {primaryAction.label}
                        </Button>
                    )}

                    {secondaryAction && (
                        <Button
                            variant='outlined'
                            startIcon={<ArrowBackOutlined />}
                            onClick={secondaryAction.onClick}
                            sx={{
                                minHeight: 44,
                                fontWeight: 600,
                                borderRadius: 1.5,
                                px: 3,
                                py: 1,
                                textTransform: 'none',
                                borderColor: 'borderPrimary',
                                color: 'text.primary',
                                '&:hover': {
                                    borderColor: 'borderLight',
                                    backgroundColor: 'rgba(255, 255, 255, 0.04)',
                                },
                            }}
                        >
                            {secondaryAction.label}
                        </Button>
                    )}
                </Box>

                {error && <ErrorDetails key={error.reference} error={error} />}
            </Box>
        </Box>
    );
}

export default ErrorState;
