import {Box, Chip, Typography} from '@mui/material';
import {Lock} from '@mui/icons-material';
import {alpha} from '@mui/material/styles';

import type {VenuesOnboardingStepProps} from '@modules/venues/types';

function VenuesOnboardingStep({stepNumber, title, description, icon, isActive, isCompleted, onClick, action}: VenuesOnboardingStepProps) {
    return (
        <Box
            onClick={isActive && !isCompleted ? onClick : undefined}
            role={isActive && !isCompleted ? 'button' : undefined}
            tabIndex={isActive && !isCompleted ? 0 : undefined}
            onKeyDown={
                isActive && !isCompleted && onClick
                    ? (e: React.KeyboardEvent) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onClick();
                          }
                      }
                    : undefined
            }
            sx={{
                position: 'relative',
                overflow: 'hidden',
                height: '100%',
                borderRadius: theme => theme.shape.borderRadius,
                cursor: isActive && !isCompleted ? 'pointer' : 'default',
                bgcolor: theme =>
                    isCompleted
                        ? alpha(theme.palette.success.main, 0.04)
                        : isActive
                            ? alpha(theme.palette.primary.main, 0.04)
                            : theme.palette.action.disabledBackground,
                border: '1px solid',
                borderColor: theme =>
                    isCompleted
                        ? alpha(theme.palette.success.main, 0.3)
                        : isActive
                            ? alpha(theme.palette.primary.main, 0.3)
                            : theme.palette.divider,
                transition: theme => theme.transitions.create(['box-shadow', 'transform'], {
                    duration: theme.transitions.duration.shortest,
                }),
                ...(isActive && !isCompleted && {
                    '&:hover': {
                        transform: 'translateY(-2px)',
                        boxShadow: theme => theme.shadows[8],
                    },
                }),
            }}
        >
            {/* Content */}
            <Box
                sx={{
                    position: 'relative',
                    zIndex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    p: 3,
                    gap: 1.5,
                    height: '100%',
                }}
            >
                {/* Header row: badge + lock/checkmark icon */}
                <Box sx={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                    <Chip
                        label={isCompleted ? 'Done' : `STEP ${stepNumber}`}
                        size='small'
                        sx={{
                            fontWeight: 700,
                            fontSize: theme => theme.typography.caption.fontSize,
                            height: 20,
                            borderRadius: theme => Number(theme.shape.borderRadius) * 1.25,
                            px: 0.5,
                            ...(isCompleted
                                ? {
                                      bgcolor: 'success.main',
                                      color: 'success.contrastText',
                                  }
                                : isActive
                                    ? {
                                          bgcolor: 'primary.main',
                                          color: 'primary.contrastText',
                                      }
                                    : {
                                          bgcolor: 'action.disabledBackground',
                                          color: 'text.disabled',
                                      }),
                        }}
                    />
                    {isCompleted ? (
                        <Box
                            component='span'
                            sx={{
                                color: 'success.main',
                                display: 'flex',
                                alignItems: 'center',
                            }}
                        >
                            <Box
                                component='span'
                                sx={{
                                    width: 20,
                                    height: 20,
                                    borderRadius: '50%',
                                    bgcolor: 'success.main',
                                    color: 'success.contrastText',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    fontSize: 14,
                                    fontWeight: 700,
                                    lineHeight: 1,
                                }}
                            >
                                ✓
                            </Box>
                        </Box>
                    ) : !isActive ? (
                        <Lock fontSize='small' color='disabled' />
                    ) : null}
                </Box>

                {/* Icon */}
                <Box
                    sx={{
                        color: isCompleted
                            ? 'success.main'
                            : isActive
                                ? 'primary.main'
                                : 'text.disabled',
                        '& .MuiSvgIcon-root': {
                            fontSize: 48,
                        },
                    }}
                >
                    {icon}
                </Box>

                {/* Title */}
                <Typography
                    variant='h6'
                    sx={{
                        fontWeight: 600,
                        color: isCompleted
                            ? 'text.primary'
                            : isActive
                                ? 'text.primary'
                                : 'text.disabled',
                    }}
                >
                    {title}
                </Typography>

                {/* Description */}
                <Typography
                    variant='body2'
                    color={isCompleted ? 'text.secondary' : isActive ? 'text.secondary' : 'text.disabled'}
                >
                    {description}
                </Typography>

                {action && (
                    <Box sx={{mt: 'auto', display: 'flex', justifyContent: 'flex-end'}}>
                        {action}
                    </Box>
                )}
            </Box>
        </Box>
    );
}

export default VenuesOnboardingStep;
