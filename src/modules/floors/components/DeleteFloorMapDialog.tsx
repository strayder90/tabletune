import React from 'react';
import {
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle, Divider,
    IconButton,
    LinearProgress,
    Stack,
    Typography, useTheme,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';

import {raisedActionSx} from '@utils/mui/formButtonSx';
import type {DeleteFloorMapDialogProps} from '@modules/floors/types';
import ErrorDetails from '@modules/app/components/ErrorDetails';
import {useShowsError} from '@modules/app/hooks/shownErrors';

function DeleteFloorMapDialog({
    open,
    floorMap,
    isSubmitting,
    submitError,
    onClose,
    onConfirm,
    usageEvents,
}: DeleteFloorMapDialogProps): React.JSX.Element {
    const light = useTheme().palette.mode === 'light';

    function handleClose(): void {
        if (!isSubmitting) {
            onClose();
        }
    }

    function handleConfirm(): void {
        if (floorMap) {
            onConfirm(floorMap.id);
        }
    }

    const hasError = Boolean(submitError);

    useShowsError(submitError);

    return (
        <Dialog
            open={open}
            onClose={handleClose}
            maxWidth='xs'
            fullWidth
            slotProps={{
                backdrop: {
                    sx: {
                        backgroundColor: 'rgba(5, 8, 15, 0.72)',
                        backdropFilter: 'blur(8px)',
                    },
                },
                paper: {
                    sx: (theme) => ({
                        borderRadius: 3,
                        overflow: 'hidden',
                        background: `
                            linear-gradient(
                                180deg,
                                rgba(255,255,255,0.025) 0%,
                                rgba(255,255,255,0) 100%
                            ),
                            ${theme.palette.background.paper}
                        `,
                        border: `1px solid ${theme.palette.glassBorder}`,
                        boxShadow: hasError
                            ? '0 24px 70px rgba(0,0,0,0.55), 0 0 40px rgba(239,68,68,0.06)'
                            : '0 24px 70px rgba(0,0,0,0.55)',
                    }),
                },
            }}
        >
            {isSubmitting && (
                <LinearProgress sx={{position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10}} />
            )}
            <DialogTitle
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1.25,
                }}
            >
                {submitError ? (
                    <>
                        <Box
                            sx={{
                                flexShrink: 0,
                                width: 28,
                                height: 28,
                                borderRadius: '50%',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                background: 'rgba(239, 68, 68, 0.12)',
                                border: '1px solid rgba(239, 68, 68, 0.25)',
                                color: light ? 'error.dark' : '#FF5C64',
                                fontSize: 18,
                                fontWeight: 700,
                            }}
                        >
                            !
                        </Box>

                        <Typography
                            component='span'
                            sx={{
                                color: light ? 'error.dark' : '#FF5C64',
                                fontWeight: 700,
                                fontSize: '1.25rem',
                            }}
                        >
                            {typeof submitError === 'string' ? 'The floor map wasn’t deleted' : submitError.title}
                        </Typography>
                    </>
                ) : (
                    'Delete Floor Map?'
                )}
                <IconButton onClick={handleClose} size='small' disabled={isSubmitting} aria-label='Close dialog' sx={{color: 'text.disabled'}}>
                    <CloseIcon />
                </IconButton>
            </DialogTitle>
            <Divider />
            <DialogContent>
                <Stack spacing={2} sx={{mt: 1}}>
                    {!submitError ? (
                        <Typography
                            variant='body2'
                            sx={{
                                color: light ? 'text.secondary' : 'rgba(255,255,255,0.65)',
                                lineHeight: 1.6,
                            }}
                        >
                            Are you sure you want to delete{' '}
                            <Box
                                component='span'
                                sx={{
                                    color: light ? 'text.primary' : 'white',
                                    fontWeight: 600,
                                }}
                            >
                                {floorMap?.name || 'this floor map'}
                            </Box>
                            {' '}and all its tables? This cannot be undone.
                        </Typography>
                    ) : (
                        <>
                            <Box>
                                <Typography
                                    variant='body2'
                                    sx={{
                                        color: 'text.secondary',
                                        lineHeight: 1.6,
                                    }}
                                >
                                    {typeof submitError === 'string' ? submitError : submitError.message}
                                </Typography>
                                {typeof submitError === 'object' && submitError.severity === 'error' && (
                                    <ErrorDetails key={submitError.reference} error={submitError} />
                                )}
                            </Box>

                            {/* Optional contextual information */}
                            <Box
                                sx={{
                                    px: 2,
                                    py: 1.5,
                                    borderRadius: 2,
                                    bgcolor: light ? 'background.default' : 'rgba(255,255,255,0.04)',
                                    border: 1, borderColor: light ? 'divider' : 'rgba(255,255,255,0.06)',
                                }}
                            >
                                <Typography
                                    variant='caption'
                                    sx={{
                                        color: 'text.disabled',
                                        display: 'block',
                                        fontSize: '0.875rem',
                                        lineHeight: 1.5,
                                    }}
                                >
                                    Floor map:{' '}
                                    <Box
                                        component='span'
                                        sx={{
                                            color: light ? 'text.primary' : 'rgba(255,255,255,0.75)',
                                            fontWeight: 600,
                                        }}
                                    >
                                        {floorMap?.name || 'Unknown'}
                                    </Box>
                                </Typography>
                            </Box>

                            {/* Used-by events — rendered only when the in-use guard fired */}
                            {usageEvents !== undefined && usageEvents.length > 0 && (
                                <Box
                                    sx={{
                                        px: 2,
                                        py: 1.5,
                                        borderRadius: 2,
                                        bgcolor: light ? 'background.default' : 'rgba(255,255,255,0.04)',
                                        border: 1, borderColor: light ? 'divider' : 'rgba(255,255,255,0.06)',
                                    }}
                                >
                                    <Typography
                                        variant='caption'
                                        sx={{
                                            color: 'text.disabled',
                                            display: 'block',
                                            fontSize: '0.875rem',
                                            lineHeight: 1.5,
                                            mb: 1,
                                        }}
                                        id='usage-list-caption'
                                    >
                                        Used by events ({usageEvents.length}):
                                    </Typography>
                                    <Stack
                                        spacing={0.75}
                                        role='list'
                                        aria-labelledby='usage-list-caption'
                                        aria-live='polite'
                                    >
                                        {usageEvents.map((event) => (
                                            <Box
                                                key={event.eventId}
                                                role='listitem'
                                                sx={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'space-between',
                                                    gap: 1,
                                                }}
                                            >
                                                <Typography
                                                    variant='caption'
                                                    sx={{
                                                        color: light ? 'text.primary' : 'rgba(255,255,255,0.75)',
                                                        fontWeight: 600,
                                                        lineHeight: 1.4,
                                                    }}
                                                >
                                                    {event.eventName}
                                                </Typography>
                                                {event.isOrphan && (
                                                    <Box
                                                        component='span'
                                                        sx={{
                                                            flexShrink: 0,
                                                            color: light ? 'error.dark' : '#FF5C64',
                                                            background: 'rgba(239,68,68,0.12)',
                                                            border: '1px solid rgba(239,68,68,0.25)',
                                                            borderRadius: 1,
                                                            whiteSpace: 'nowrap',
                                                            fontSize: '0.75rem',
                                                            lineHeight: 1.4,
                                                            px: 0.75,
                                                            py: 0.25,
                                                        }}
                                                    >
                                                        event deleted — snapshot remains
                                                    </Box>
                                                )}
                                                {event.unreadable && !event.isOrphan && (
                                                    <Box
                                                        component='span'
                                                        sx={{
                                                            flexShrink: 0,
                                                            color: 'text.disabled',
                                                            bgcolor: light ? 'background.default' : 'rgba(255,255,255,0.04)',
                                                            border: 1, borderColor: light ? 'divider' : 'rgba(255,255,255,0.06)',
                                                            borderRadius: 1,
                                                            whiteSpace: 'nowrap',
                                                            fontSize: '0.75rem',
                                                            lineHeight: 1.4,
                                                            px: 0.75,
                                                            py: 0.25,
                                                        }}
                                                    >
                                                        could not load event
                                                    </Box>
                                                )}
                                            </Box>
                                        ))}
                                    </Stack>
                                </Box>
                            )}
                        </>
                    )}
                </Stack>
            </DialogContent>
            <DialogActions sx={{px: 3, pb: 2}}>
                {submitError ? (
                    // Error state: ONLY close
                    <Button
                        onClick={handleClose}
                        variant='contained'
                        fullWidth
                        sx={{
                            whiteSpace: 'nowrap',
                            fontWeight: 600,
                            borderRadius: 1.5,
                            width: '30%',
                            px: 2.5,
                            ...raisedActionSx,
                            textTransform: 'none' as const,
                        }}
                    >
                        Close
                    </Button>
                ) : (
                <>
                    <Button onClick={handleClose} variant='outlined' size='small' disabled={isSubmitting}>
                        Cancel
                    </Button>
                    <Button
                        onClick={handleConfirm}
                        variant='outlined'
                        size='small'
                        color='error'
                        disabled={isSubmitting}
                    >
                        {isSubmitting ? 'Deleting...' : 'Delete'}
                    </Button>
                </>
            )}
            </DialogActions>
        </Dialog>
    );
}

export default DeleteFloorMapDialog;
