import {Box, Button, Container, Grid, Typography, useMediaQuery, useTheme} from '@mui/material';
import ArrowCircleUp from '@mui/icons-material/ArrowCircleUp';
import Business from '@mui/icons-material/Business';
import CalendarMonth from '@mui/icons-material/CalendarMonth';
import CheckCircle from '@mui/icons-material/CheckCircle';
import ChevronRight from '@mui/icons-material/ChevronRight';
import Lightbulb from '@mui/icons-material/Lightbulb';
import Map from '@mui/icons-material/Map';
import People from '@mui/icons-material/People';
import {alpha} from '@mui/material/styles';
import type {SxProps, Theme} from '@mui/material';

import {useAppSelector} from '@redux/hooks';
import {selectCompletedSteps} from '@redux/venue/venueSelectors';
import type {VenuesOnboardingProps} from '@modules/venues/types';
import VenuesOnboardingStep from '@modules/venues/components/VenuesOnboardingStep';

const STEP_DEFS = [
    {stepNumber: 1, title: 'Create your first Venue', description: 'Set up your venue to start managing reservations.', icon: <Business />},
    {stepNumber: 2, title: 'Design your floor layout', description: 'Create floor plan with tables and seating areas.', icon: <Map />},
    {stepNumber: 3, title: 'Add your team members', description: 'Add staff and assign roles for your venue.', icon: <People />},
    {stepNumber: 4, title: 'Schedule your first event', description: 'Create events to organize and manage reservations.', icon: <CalendarMonth />},
] as const;

// Shared disabled success pill for completed steps without a per-step action
// (cards 3 and 4) — full-green via the '&.Mui-disabled' override
const completedPill = (
    <Button
        fullWidth
        variant='contained'
        color='success'
        disabled
        startIcon={<CheckCircle />}
        sx={{
            textTransform: 'none',
            fontWeight: 600,
            minHeight: 40,
            borderRadius: 2,
            cursor: 'default',
            '&.Mui-disabled': {bgcolor: 'success.main', color: 'success.contrastText'},
        }}
    >
        Completed
    </Button>
);

// Shared ACTIVE-step action builder — used by BOTH the desktop grid (only for the
// `isActive && !isCompleted` branches) and the mobile single-card wizard. Step 4
// renders its Start+Skip group; earlier active steps render a single Start step.
function buildActiveStepAction(
    step: (typeof STEP_DEFS)[number],
    theme: Theme,
    onCreateClick: () => void,
    onStepClick?: (stepNumber: number) => void,
    onSkipStep?: (stepNumber: number) => void
): React.ReactNode {
    if (step.stepNumber === 4) {
        return (
            <Box sx={{display: 'flex', gap: 1, width: '100%'}}>
                <Button
                    fullWidth
                    size='small'
                    variant='contained'
                    endIcon={<ChevronRight />}
                    onClick={() => onStepClick?.(4)}
                    sx={{
                        textTransform: 'none',
                        fontWeight: 600,
                        fontSize: '0.875rem',
                        minHeight: 40,
                        px: 1.5,
                        borderRadius: 2,
                        boxShadow: 'none',
                        background: theme.palette.gradientPrimary,
                    }}
                >
                    Start step
                </Button>
                <Button
                    fullWidth
                    size='small'
                    variant='text'
                    onClick={() => onSkipStep?.(4)}
                    sx={{textTransform: 'none', fontWeight: 600, fontSize: '0.875rem', minHeight: 40, borderRadius: 2}}
                >
                    Skip for now
                </Button>
            </Box>
        );
    }

    const handleClick = step.stepNumber === 1 ? onCreateClick : () => onStepClick?.(step.stepNumber);

    return (
        <Button
            fullWidth
            variant='contained'
            endIcon={<ChevronRight />}
            onClick={handleClick}
            sx={{textTransform: 'none', fontWeight: 600, minHeight: 40, borderRadius: 2, background: theme.palette.gradientPrimary}}
        >
            Start step
        </Button>
    );
}

// Mobile wizard card enter animation — keyed by the active step so the card
// remounts (and re-animates) whenever the wizard advances to the next step.
const animSx: SxProps<Theme> = {
    '@keyframes onboardingStepEnter': {
        from: {opacity: 0, transform: 'translateY(12px)'},
        to: {opacity: 1, transform: 'translateY(0)'},
    },
    '@media (prefers-reduced-motion: no-preference)': {
        animation: 'onboardingStepEnter 300ms ease-out',
    },
};

// Mobile progress-dot styling per state: completed = solid success, current =
// enlarged gradient-primary with glow, pending = outlined.
function buildDotSx(theme: Theme, isCompleted: boolean, isCurrent: boolean): SxProps<Theme> {
    const geometry: SxProps<Theme> = {
        width: 10,
        height: 10,
        borderRadius: '50%',
        flexShrink: 0,
        pointerEvents: 'none',
    };

    if (isCompleted) {
        return {...geometry, bgcolor: 'success.main'};
    }

    if (isCurrent) {
        return {
            ...geometry,
            width: 16,
            height: 16,
            bgcolor: 'primary.main',
            background: theme.palette.gradientPrimary,
            boxShadow: `0 0 16px ${alpha(theme.palette.primary.main, 0.5)}`,
        };
    }

    return {...geometry, bgcolor: 'transparent', border: '1px solid', borderColor: 'text.disabled'};
}

function VenuesOnboarding({onCreateClick, onStepClick, onSkipStep, onViewVenue, onViewFloor, onGoToVenues}: VenuesOnboardingProps): React.JSX.Element {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

    const completedSteps = useAppSelector(selectCompletedSteps);
    const completedCount = completedSteps.length;
    const progressPercent = (completedCount / 4) * 100;

    // Tip panel CTA unlocks only once the first two steps are completed
    const areFirstTwoStepsDone = completedSteps.includes(1) && completedSteps.includes(2);

    // First step not yet completed is the active (clickable) one
    const activeStepDef = STEP_DEFS.find(s => !completedSteps.includes(s.stepNumber));
    const activeStep = activeStepDef?.stepNumber ?? null;

    return (
        <Box
            sx={{
                position: 'relative',
                overflow: 'hidden',
                minHeight: '70vh',
                p: {xs: 2, md: 3},
                bgcolor: 'background.default',
            }}
        >
            <Box
                aria-hidden
                sx={{
                    pointerEvents: 'none',
                    position: 'absolute',
                    inset: 0,
                    zIndex: 0,
                }}
            >
                <Box
                    sx={{
                        position: 'absolute',
                        top: '-10%',
                        left: '-10%',
                        width: 480,
                        height: 480,
                        background: `radial-gradient(circle, ${alpha(theme.palette.primary.main, 0.12)}, transparent 70%)`,
                    }}
                />
                <Box
                    sx={{
                        position: 'absolute',
                        bottom: '-15%',
                        right: '-10%',
                        width: 520,
                        height: 520,
                        background: `radial-gradient(circle, ${alpha(theme.palette.secondary.main, 0.10)}, transparent 70%)`,
                    }}
                />
                <Box
                    sx={{
                        position: 'absolute',
                        top: -140,
                        left: -180,
                        width: 640,
                        height: 640,
                        borderRadius: '50%',
                        border: '1px solid',
                        borderColor: alpha(theme.palette.primary.main, 0.15),
                    }}
                />
                <Box
                    sx={{
                        position: 'absolute',
                        bottom: -90,
                        right: -70,
                        width: 420,
                        height: 420,
                        borderRadius: '50%',
                        border: '1px solid',
                        borderColor: alpha(theme.palette.primary.main, 0.15),
                    }}
                />
                <Box sx={{position: 'absolute', top: '18%', left: '8%', width: 6, height: 6, borderRadius: '50%', bgcolor: alpha(theme.palette.beige.main, 0.25)}} />
                <Box sx={{position: 'absolute', top: '32%', right: '12%', width: 4, height: 4, borderRadius: '50%', bgcolor: alpha(theme.palette.goldAccent, 0.2)}} />
                <Box sx={{position: 'absolute', top: '55%', left: '14%', width: 5, height: 5, borderRadius: '50%', bgcolor: alpha(theme.palette.goldAccent, 0.2)}} />
                <Box sx={{position: 'absolute', bottom: '24%', left: '24%', width: 4, height: 4, borderRadius: '50%', bgcolor: alpha(theme.palette.beige.main, 0.25)}} />
                <Box sx={{position: 'absolute', top: '12%', right: '28%', width: 5, height: 5, borderRadius: '50%', bgcolor: alpha(theme.palette.beige.main, 0.25)}} />
                <Box sx={{position: 'absolute', bottom: '34%', right: '7%', width: 6, height: 6, borderRadius: '50%', bgcolor: alpha(theme.palette.goldAccent, 0.2)}} />
            </Box>

            <Container maxWidth='lg' sx={{position: 'relative', zIndex: 1}}>
                <Box sx={{display: 'flex', justifyContent: 'center'}}>
                    <Box
                        sx={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            px: 1.5,
                            py: 0.5,
                            borderRadius: 999,
                            bgcolor: 'glassBackground',
                            border: '1px solid',
                            borderColor: alpha(theme.palette.primary.main, 0.35),
                        }}
                    >
                        <Typography sx={{fontSize: {xs: 13, md: 14}, fontWeight: 600, color: 'beige.main'}}>
                            🎉 Let&apos;s get your venue ready!
                        </Typography>
                    </Box>
                </Box>

                <Typography
                    component='h1'
                    sx={{
                        textAlign: 'center',
                        fontWeight: 700,
                        letterSpacing: '-0.02em',
                        fontSize: {xs: '2rem', sm: '2.75rem', md: '3.5rem'},
                        mt: 2,
                        color: 'text.primary',
                    }}
                >
                    {'Welcome to '}
                    <Box
                        component='span'
                        sx={{
                            color: 'primary.main',
                            background: theme.palette.gradientPrimary,
                            WebkitBackgroundClip: 'text',
                            WebkitTextFillColor: 'transparent',
                        }}
                    >
                        TableTune!
                    </Box>
                </Typography>

                <Typography variant='body1' sx={{textAlign: 'center', color: 'text.secondary', mt: 1}}>
                    {completedCount === 0
                        ? 'Complete steps to start managing reservations'
                        : 'Great start! Keep going to finish setting up your venue.'}
                </Typography>

                <Box sx={{maxWidth: 640, mx: 'auto', my: {xs: 3, md: 4}, textAlign: 'center'}}>
                    <Typography
                        variant='body2'
                        component='span'
                        sx={{
                            display: 'inline-block',
                            px: 1.5,
                            py: 0.5,
                            borderRadius: 999,
                            bgcolor: 'backgroundInput',
                            border: '1px solid',
                            borderColor: 'borderPrimary',
                            color: 'text.secondary',
                        }}
                    >
                        {`${completedCount} of 4 steps completed`}
                    </Typography>
                    <Box
                        role='progressbar'
                        aria-valuemin={0}
                        aria-valuemax={4}
                        aria-valuenow={completedCount}
                        aria-label='Onboarding progress'
                        sx={{
                            mt: 1.5,
                            height: {xs: 8, md: 10},
                            borderRadius: 999,
                            bgcolor: 'backgroundInput',
                            border: '1px solid',
                            borderColor: 'borderPrimary',
                            overflow: 'hidden',
                        }}
                    >
                        <Box
                            sx={{
                                width: `${progressPercent}%`,
                                height: '100%',
                                borderRadius: 999,
                                background: theme.palette.gradientPrimary,
                                transition: theme.transitions.create('width', {
                                    duration: theme.transitions.duration.standard,
                                }),
                                '@media (prefers-reduced-motion: reduce)': {
                                    transition: 'none',
                                },
                            }}
                        />
                    </Box>
                    {completedCount === 4 && (
                        <Typography variant='body2' sx={{color: 'textMuted', mt: 1.5}}>
                            All set! Your venue is ready to go.
                        </Typography>
                    )}
                    {completedCount > 0 && completedCount < 4 && (
                        <Typography variant='body2' sx={{color: 'textMuted', mt: 1.5}}>
                            Continue with the remaining steps to unlock full venue management.
                        </Typography>
                    )}
                </Box>

                {isMobile ? (
                    <Box
                        sx={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 1.5,
                            mt: {xs: 2.5},
                            maxWidth: 420,
                            mx: 'auto',
                        }}
                    >
                        {activeStepDef !== undefined && (
                            <Box key={activeStep} sx={animSx}>
                                <VenuesOnboardingStep
                                    stepNumber={activeStepDef.stepNumber}
                                    title={activeStepDef.title}
                                    description={activeStepDef.description}
                                    icon={activeStepDef.icon}
                                    isActive
                                    isCompleted={false}
                                    compact
                                    onClick={
                                        activeStepDef.stepNumber === 1
                                            ? onCreateClick
                                            : () => onStepClick?.(activeStepDef.stepNumber)
                                    }
                                    action={buildActiveStepAction(activeStepDef, theme, onCreateClick, onStepClick, onSkipStep)}
                                />
                            </Box>
                        )}
                        <Box
                            component='ol'
                            aria-label='Onboarding step progress'
                            sx={{
                                listStyle: 'none',
                                p: 0,
                                m: 0,
                                display: 'flex',
                                justifyContent: 'center',
                                alignItems: 'center',
                                gap: 1,
                                maxWidth: 420,
                                mx: 'auto',
                            }}
                        >
                            {STEP_DEFS.map(step => {
                                const isCompleted = completedSteps.includes(step.stepNumber);
                                const isCurrent = step.stepNumber === activeStep;
                                const ariaLabel = `Step ${step.stepNumber}, ${
                                    isCompleted ? 'completed' : isCurrent ? 'current step' : 'upcoming'
                                }`;

                                return (
                                    <Box
                                        component='li'
                                        key={step.stepNumber}
                                        aria-label={ariaLabel}
                                        aria-current={isCurrent ? 'step' : undefined}
                                        sx={buildDotSx(theme, isCompleted, isCurrent)}
                                    />
                                );
                            })}
                        </Box>
                    </Box>
                ) : (
                <Grid container spacing={{xs: 2, md: 3}} sx={{mt: {xs: 3, md: 4}}}>
                    {STEP_DEFS.map(step => {
                        const isCompleted = completedSteps.includes(step.stepNumber);
                        const isActive = step.stepNumber === activeStep;
                        const isStepFour = step.stepNumber === 4;
                        // Card-body activation: card 1 opens venue creation, card 4 STARTS the
                        // event step (same handler as its "Start step" button) — NOT skip
                        const handleClick =
                            step.stepNumber === 1
                                ? onCreateClick
                                : isStepFour
                                    ? () => onStepClick?.(4)
                                    : () => onStepClick?.(step.stepNumber);
                        const action =
                            isActive && !isCompleted ? (
                                buildActiveStepAction(step, theme, onCreateClick, onStepClick, onSkipStep)
                            ) : isCompleted && step.stepNumber === 1 && onViewVenue ? (
                                <Button
                                    fullWidth
                                    variant='contained'
                                    color='success'
                                    startIcon={<ArrowCircleUp />}
                                    onClick={onViewVenue}
                                    sx={{textTransform: 'none', fontWeight: 600, minHeight: 40, borderRadius: 2}}
                                >
                                    View Venue
                                </Button>
                            ) : isCompleted && step.stepNumber === 2 && onViewFloor ? (
                                <Button
                                    fullWidth
                                    variant='contained'
                                    color='success'
                                    startIcon={<ArrowCircleUp />}
                                    onClick={onViewFloor}
                                    sx={{textTransform: 'none', fontWeight: 600, minHeight: 40, borderRadius: 2}}
                                >
                                    View Floor
                                </Button>
                            ) : isCompleted && step.stepNumber === 4 ? (
                                // Completed card 4 keeps the pill PLUS a working exit hatch
                                <Box sx={{display: 'flex', gap: 1, width: '100%'}}>
                                    {completedPill}
                                    <Button
                                        fullWidth
                                        size='small'
                                        variant='text'
                                        onClick={() => onSkipStep?.(4)}
                                        sx={{textTransform: 'none', fontWeight: 600, minHeight: 40, borderRadius: 2}}
                                    >
                                        Skip for now
                                    </Button>
                                </Box>
                            ) : isCompleted && step.stepNumber === 3 ? (
                                completedPill
                            ) : undefined;

                        return (
                            <Grid key={step.stepNumber} size={{xs: 12, sm: 6, md: 3}}>
                                <VenuesOnboardingStep
                                    stepNumber={step.stepNumber}
                                    title={step.title}
                                    description={step.description}
                                    icon={step.icon}
                                    isActive={isActive}
                                    isCompleted={isCompleted}
                                    onClick={isActive ? handleClick : undefined}
                                    action={action}
                                />
                            </Grid>
                        );
                    })}
                </Grid>
                )}

                <Box
                    sx={{
                        mt: {xs: 2.5, md: 6},
                        p: {xs: 1.5, md: 3},
                        borderRadius: 3,
                        bgcolor: 'glassBackground',
                        border: '1px solid',
                        borderColor: 'glassBorder',
                        display: 'flex',
                        flexDirection: {xs: 'column', sm: 'row'},
                        alignItems: 'center',
                        gap: {xs: 1.5, md: 2},
                    }}
                >
                    <Box
                        sx={{
                            flexShrink: 0,
                            width: {xs: 36, sm: 48},
                            height: {xs: 36, sm: 48},
                            borderRadius: '50%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            bgcolor: alpha(theme.palette.secondary.main, 0.15),
                            border: '1px solid',
                            borderColor: alpha(theme.palette.secondary.main, 0.35),
                        }}
                    >
                        <Lightbulb sx={{color: 'secondary.light'}} />
                    </Box>
                    <Box sx={{flex: 1, textAlign: {xs: 'center', sm: 'left'}}}>
                        <Typography variant='body1' sx={{color: 'text.primary', fontWeight: 600, fontSize: {xs: '0.8125rem', sm: 'inherit'}}}>
                            Tip: Complete first two steps to unlock your Dashboard.
                        </Typography>
                        <Typography variant='body2' sx={{color: 'textMuted', mt: 0.5}}>
                            You can always complete the remaining steps later - your progress is automatically saved.
                        </Typography>
                    </Box>
                    <Button
                        variant='contained'
                        endIcon={<Business />}
                        disabled={!areFirstTwoStepsDone}
                        onClick={() => onGoToVenues?.()}
                        sx={{
                            background: theme.palette.gradientPrimary,
                            textTransform: 'none',
                            fontWeight: 600,
                            minHeight: {xs: 36, sm: 44},
                            borderRadius: 2,
                            px: 3,
                            width: {xs: '100%', sm: 'auto'},
                        }}
                    >
                        Go to Venues
                    </Button>
                </Box>
            </Container>
        </Box>
    );
}

export default VenuesOnboarding;
