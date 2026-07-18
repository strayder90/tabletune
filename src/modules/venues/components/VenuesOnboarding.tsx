import {Box, Button, Divider, Grid, LinearProgress, Typography} from '@mui/material';
import {Business, CalendarMonth, Forward, Map, People} from '@mui/icons-material';

import {useAppSelector} from '@redux/hooks';
import {selectCompletedSteps} from '@redux/venue/venueSelectors';
import type {VenuesOnboardingProps} from '@modules/venues/types';

import VenuesOnboardingStep from './VenuesOnboardingStep';

const STEP_DEFS = [
    {stepNumber: 1, title: 'Create your first Venue', description: 'Set up your venue to start managing reservations.', icon: <Business />},
    {stepNumber: 2, title: 'Design your floor layout', description: 'Create floor plans with tables and seating areas.', icon: <Map />},
    {stepNumber: 3, title: 'Add your team members', description: 'Invite staff and assign roles for your venue.', icon: <People />},
    {stepNumber: 4, title: 'Schedule your first event', description: 'Create events to organize and manage reservations.', icon: <CalendarMonth />},
] as const;

function VenuesOnboarding({onCreateClick, onStepClick, onSkipStep}: VenuesOnboardingProps) {
    const completedSteps = useAppSelector(selectCompletedSteps);
    const completedCount = completedSteps.length;
    const progressPercent = (completedCount / 4) * 100;

    // First step not yet completed is the active (clickable) one
    const activeStep = STEP_DEFS.find(s => !completedSteps.includes(s.stepNumber))?.stepNumber ?? null;

    return (
        <Box
            sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: '70vh',
                p: {xs: 2, md: 3},
            }}
        >
            {/* Centered welcome section */}
            <Box
                sx={{
                    width: '100%',
                    maxWidth: 860,
                    mx: 'auto',
                    textAlign: 'center',
                }}
            >
                <Typography
                    variant='h3'
                    sx={{
                        fontWeight: 700,
                        fontSize: {xs: '1.75rem', md: '2.25rem'},
                        letterSpacing: '-0.02em',
                    }}
                >
                    Welcome to TableTune!
                </Typography>
                <Typography
                    variant='body1'
                    color='text.secondary'
                    sx={{mt: 1, mb: 0}}
                >
                    {completedCount > 0
                        ? 'Great start! Keep going to finish setting up.'
                        : 'Complete steps to start managing reservations'}
                </Typography>
            </Box>

            {/* Progress divider */}
            <Box sx={{width: '100%', maxWidth: 860, mx: 'auto'}}>
                <Divider sx={{my: 3}} />
            </Box>

            {/* Progress bar — centered */}
            <Box
                sx={{
                    width: '100%',
                    maxWidth: 860,
                    mx: 'auto',
                    textAlign: 'center',
                    mb: 3,
                }}
            >
                <Typography variant='body2' color='text.secondary'>
                    {completedCount} of 4 steps completed
                </Typography>
                <LinearProgress
                    value={progressPercent}
                    variant='determinate'
                    color={completedCount === 4 ? 'success' : 'primary'}
                    sx={{mt: 1, borderRadius: 1, height: 8}}
                />
            </Box>

            {/* Completion prompt — shown when some steps remain */}
            {completedCount > 0 && completedCount < 4 && (
                <Box
                    sx={{
                        width: '100%',
                        maxWidth: 860,
                        mx: 'auto',
                        textAlign: 'center',
                        mb: 3,
                    }}
                >
                    <Typography variant='body1' color='text.secondary' sx={{fontStyle: 'italic'}}>
                        Continue with the remaining steps to unlock venue management.
                    </Typography>
                </Box>
            )}

            {/* Step cards grid — 2x2 layout */}
            <Box sx={{width: '100%', maxWidth: 860, mx: 'auto'}}>
                <Grid container spacing={3}>
                    {STEP_DEFS.map(step => {
                        const isCompleted = completedSteps.includes(step.stepNumber);
                        const isActive = step.stepNumber === activeStep;

                        return (
                            <Grid key={step.stepNumber} size={{xs: 12, sm: 6}}>
                                <VenuesOnboardingStep
                                    stepNumber={step.stepNumber}
                                    title={step.title}
                                    description={step.description}
                                    icon={step.icon}
                                    isActive={isActive}
                                    isCompleted={isCompleted}
                                    onClick={isActive ? (step.stepNumber === 1 ? onCreateClick : () => onStepClick?.(step.stepNumber)) : undefined}
                                    action={
                                        step.stepNumber === 4 && isActive && !isCompleted
                                            ? (
                                                <Button
                                                    size='small'
                                                    variant='text'
                                                    endIcon={<Forward />}
                                                    onClick={() => onSkipStep?.(step.stepNumber)}
                                                    sx={{textTransform: 'none', fontWeight: 600}}
                                                >
                                                    Skip
                                                </Button>
                                            ) : undefined
                                    }
                                />
                            </Grid>
                        );
                    })}
                </Grid>
            </Box>
        </Box>
    );
}

export default VenuesOnboarding;
