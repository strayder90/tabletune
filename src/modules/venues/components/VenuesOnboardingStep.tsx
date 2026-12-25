import {Box, Chip, Divider, Typography, useTheme} from '@mui/material';
import CheckCircle from '@mui/icons-material/CheckCircle';
import Lock from '@mui/icons-material/Lock';
import {alpha} from '@mui/material/styles';

import type {VenuesOnboardingStepProps} from '@modules/venues/types';

function VenuesOnboardingStep({
    stepNumber,
    title,
    description,
    icon,
    isActive,
    isCompleted,
    onClick,
    action,
    compact = false,
}: VenuesOnboardingStepProps): React.JSX.Element {
    const theme = useTheme();

    const accentKey: 'primary' | 'secondary' | 'info' | 'beige' = (
        {
            1: 'primary',
            2: 'secondary',
            3: 'info',
            4: 'beige',
        } as Partial<Record<number, 'primary' | 'secondary' | 'info' | 'beige'>>
    )[stepNumber] ?? 'primary';

    const interactive = isActive && !isCompleted;
    const locked = !isActive && !isCompleted;

    const accent = theme.palette[accentKey];
    const state = isCompleted ? theme.palette.success : accent;
    const stateMain = state.main;
    const stateLight = state.light;
    const stateContrastText = state.contrastText;

    const iconColor = isCompleted
        ? theme.palette.success.main
        : interactive
            ? accent.main
            : theme.palette.text.disabled;

    const handleCardClick = (e: React.MouseEvent<HTMLDivElement>): void => {
        if ((e.target as HTMLElement).closest('button')) return;

        if (isActive && !isCompleted && onClick) onClick();
    };

    const handleCardKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): void => {
        if ((e.key !== 'Enter' && e.key !== ' ') || e.target !== e.currentTarget) return;
        e.preventDefault();

        if (isActive && !isCompleted && onClick) onClick();
    };

    return (
        <Box
            role={interactive ? 'button' : undefined}
            tabIndex={interactive ? 0 : undefined}
            aria-disabled={locked ? true : undefined}
            onClick={interactive ? handleCardClick : undefined}
            onKeyDown={interactive ? handleCardKeyDown : undefined}
            sx={{
                position: 'relative',
                overflow: 'hidden',
                height: '100%',
                borderRadius: 5,
                border: '1px solid',
                borderColor: isCompleted
                    ? alpha(theme.palette.success.main, 0.35)
                    : interactive
                        ? alpha(accent.main, 0.45)
                        : theme.palette.divider,
                backgroundColor: isCompleted
                    ? alpha(theme.palette.success.main, 0.05)
                    : interactive
                        ? theme.palette.background.paper
                        : alpha(theme.palette.text.disabled, 0.04),
                boxShadow: isCompleted
                    ? `0 0 24px ${alpha(theme.palette.success.main, 0.12)}`
                    : undefined,
                cursor: interactive ? 'pointer' : 'default',
                transition: theme.transitions.create(['transform', 'box-shadow', 'border-color'], {
                    duration: theme.transitions.duration.shortest,
                }),
                ...(interactive && {
                    '&:focus-visible': {
                        outline: '2px solid',
                        outlineColor: 'borderFocus',
                        outlineOffset: 2,
                    },
                    '@media (prefers-reduced-motion: no-preference)': {
                        '&:hover': {
                            transform: 'translateY(-3px)',
                            borderColor: alpha(accent.main, 0.7),
                            boxShadow: `0 8px 24px ${alpha(accent.main, 0.18)}`,
                        },
                    },
                }),
            }}
        >
            <Box
                aria-hidden
                sx={{
                    pointerEvents: 'none',
                    position: 'absolute',
                    inset: 0,
                    zIndex: 0,
                    background: `linear-gradient(180deg, ${alpha(theme.palette.common.white, 0.03)}, transparent 40%)`,
                }}
            />
            <Box
                sx={{
                    position: 'relative',
                    zIndex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    p: compact ? 1.5 : {xs: 2.5, md: 3},
                    gap: compact ? 1 : 1.5,
                    height: '100%',
                }}
            >
                <Box sx={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                    <Chip
                        label={isCompleted ? 'Done' : `STEP ${stepNumber}`}
                        size='small'
                        sx={{
                            fontWeight: 700,
                            ...(isCompleted
                                ? {bgcolor: stateMain, color: stateContrastText}
                                : interactive
                                    ? {
                                          bgcolor: alpha(stateMain, 0.18),
                                          color: stateLight,
                                          border: `1px solid ${alpha(stateMain, 0.35)}`,
                                      }
                                    : {
                                          bgcolor: 'action.disabledBackground',
                                          color: 'text.disabled',
                                      }),
                        }}
                    />
                    {isCompleted ? (
                        <CheckCircle sx={{color: 'success.light'}} />
                    ) : interactive ? null : (
                        <Lock fontSize='small' sx={{color: 'text.disabled'}} />
                    )}
                </Box>

                <Box
                    sx={{
                        mx: 'auto',
                        my: 1,
                        width: compact ? 48 : {xs: 64, md: 80},
                        height: compact ? 48 : {xs: 64, md: 80},
                        borderRadius: 1.5,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        bgcolor: alpha(iconColor, 0.08),
                        border: `1px solid ${alpha(iconColor, 0.18)}`,
                        ...(isCompleted && {
                            filter: `drop-shadow(0 0 12px ${alpha(theme.palette.success.main, 0.35)})`,
                        }),
                    }}
                >
                    <Box
                        sx={{
                            color: iconColor,
                            display: 'flex',
                            '& .MuiSvgIcon-root': {
                                fontSize: compact ? 28 : {xs: 36, md: 44},
                            },
                        }}
                    >
                        {icon}
                    </Box>
                </Box>

                <Typography
                    variant='h6'
                    sx={{
                        textAlign: 'center',
                        fontWeight: 700,
                        fontSize: compact ? '1.15rem' : {xs: '1.4rem', md: '1.22rem'},
                        color: locked ? 'text.disabled' : 'text.primary',
                    }}
                >
                    {title}
                </Typography>

                <Typography variant='body1' sx={{
                    textAlign: 'center',
                    color: 'text.disabled',
                    fontSize: compact ? 13 : 15,
                }}
                >
                    {description}
                </Typography>

                <Divider />

                <Box sx={{mt: 'auto', pt: 1, width: '100%'}}>{action}</Box>
            </Box>
        </Box>
    );
}

export default VenuesOnboardingStep;
