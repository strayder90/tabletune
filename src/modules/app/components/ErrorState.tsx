import React, {useState, useEffect} from 'react';
import {
    Box,
    Button,
    Collapse,
    Typography,
} from '@mui/material';
import {
    ErrorOutlineOutlined,
    RefreshOutlined,
    ArrowBackOutlined,
    CheckOutlined,
    ContentCopyOutlined,
} from '@mui/icons-material';

import type {ErrorStateProps} from '@modules/app/types';

const DEFAULT_TITLE = 'Something Went Wrong';
const DEFAULT_DESCRIPTION =
    "We couldn't load your data right now. This may be a temporary issue. Please try again in a moment.";

function ErrorState({
    title = DEFAULT_TITLE,
    description = DEFAULT_DESCRIPTION,
    error,
    onRetry,
    primaryAction,
    secondaryAction,
    icon,
}: ErrorStateProps): React.JSX.Element {
    const [showTech, setShowTech] = useState(false);
    const [copied, setCopied] = useState(false);
    const [visible, setVisible] = useState(false);

    // Log error on mount (dev only)
    useEffect(() => {
        if (error && import.meta.env.DEV) {
            // eslint-disable-next-line no-console
            console.error('[ErrorState]', error);
        }
    }, [error]);

    // Fade-in on mount
    useEffect(() => {
        const id = requestAnimationFrame(() => setVisible(true));

        return () => cancelAnimationFrame(id);
    }, []);

    const errorMessage =
        error instanceof Error
            ? error.message
            : error
              ? String(error)
              : null;

    const isFirebaseIndexError =
        errorMessage?.includes('requires an index') ?? false;



    function handleCopyError(): void {
        if (errorMessage) {
            void navigator.clipboard.writeText(errorMessage);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }
    }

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
                        backgroundColor: 'rgba(239, 68, 68, 0.08)',
                        color: theme.palette.error.main,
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
                    {isFirebaseIndexError
                        ? 'A database index needs to be created for this query. Click the link in Technical Details below to create it, or contact support for assistance.'
                        : description}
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
                            sx={{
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
                            }}
                        >
                            Retry
                        </Button>
                    )}

                    {primaryAction && (
                        <Button
                            variant='contained'
                            onClick={primaryAction.onClick}
                            sx={{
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
                            }}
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

                {/* Technical details (expandable) */}
                {errorMessage && (
                    <Box sx={{width: '100%', mt: 1}}>
                        <Button
                            variant='text'
                            size='small'
                            onClick={() => setShowTech((prev) => !prev)}
                            sx={{
                                textTransform: 'none',
                                fontWeight: 500,
                                fontSize: '0.8rem',
                                color: 'text.disabled',
                                '&:hover': {
                                    color: 'text.secondary',
                                    backgroundColor: 'transparent',
                                },
                            }}
                        >
                            {showTech ? 'Hide Technical Details' : 'Show Technical Details'}
                        </Button>
                        <Collapse in={showTech}>
                            <Box
                                sx={{
                                    mt: 1.5,
                                    p: 2,
                                    borderRadius: 1.5,
                                    backgroundColor: 'rgba(0, 0, 0, 0.2)',
                                    border: '1px solid',
                                    borderColor: 'divider',
                                    textAlign: 'left',
                                }}
                            >
                                <Typography
                                    variant='caption'
                                    component='pre'
                                    sx={{
                                        color: 'text.disabled',
                                        fontSize: '0.75rem',
                                        lineHeight: 1.5,
                                        whiteSpace: 'pre-wrap',
                                        wordBreak: 'break-word',
                                        m: 0,
                                        mb: 1.5,
                                        fontFamily: 'monospace',
                                    }}
                                >
                                    {errorMessage}
                                </Typography>

                                <Button
                                    variant='text'
                                    size='small'
                                    startIcon={copied ? <CheckOutlined /> : <ContentCopyOutlined />}
                                    onClick={handleCopyError}
                                    sx={{
                                        textTransform: 'none',
                                        fontSize: '0.75rem',
                                        fontWeight: 500,
                                        color: 'text.disabled',
                                        '&:hover': {color: 'text.secondary', backgroundColor: 'transparent'},
                                        minWidth: 0,
                                        px: 0.5,
                                    }}
                                >
                                    {copied ? 'Copied' : 'Copy Error'}
                                </Button>
                            </Box>
                        </Collapse>
                    </Box>
                )}
            </Box>
        </Box>
    );
}

export default ErrorState;
