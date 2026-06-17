import {Box, Button, Typography} from '@mui/material';
import {Add} from '@mui/icons-material';

import type {VenuesEmptyStateProps} from '../types';

function VenuesEmptyState({onCreateClick}: VenuesEmptyStateProps) {
    return (
        <Box
            sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: '70vh',
                p: {xs: 2, md: 3},
                position: 'relative',
                overflow: 'hidden',
            }}
        >
            {/* Decorative gradient glow */}
            <Box
                sx={{
                    position: 'absolute',
                    width: {xs: 300, md: 500},
                    height: {xs: 300, md: 500},
                    borderRadius: '50%',
                    background: 'radial-gradient(circle, rgba(91, 140, 255, 0.12) 0%, transparent 70%)',
                    top: '10%',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    pointerEvents: 'none',
                }}
            />

            {/* Decorative icon container */}
            <Box
                sx={{
                    width: {xs: 100, md: 120},
                    height: {xs: 100, md: 120},
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, rgba(91, 140, 255, 0.2) 0%, rgba(139, 92, 246, 0.2) 100%)',
                    border: '2px solid',
                    borderColor: 'rgba(91, 140, 255, 0.25)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    mb: 4,
                    backdropFilter: 'blur(8px)',
                    boxShadow: '0 0 60px rgba(91, 140, 255, 0.15)',
                }}
            >
                <Box
                    sx={{
                        width: {xs: 44, md: 52},
                        height: {xs: 44, md: 52},
                        position: 'relative',
                    }}
                >
                    {/* SVG building icon inline */}
                    <svg viewBox='0 0 24 24' fill='none' xmlns='http://www.w3.org/2000/svg' style={{width: '100%', height: '100%'}}>
                        <rect x='4' y='10' width='16' height='11' rx='1' stroke='#5B8CFF' strokeWidth='1.5' fill='rgba(91, 140, 255, 0.1)'/>
                        <rect x='7' y='12' width='3' height='3' rx='0.5' fill='#5B8CFF' opacity='0.6'/>
                        <rect x='14' y='12' width='3' height='3' rx='0.5' fill='#5B8CFF' opacity='0.6'/>
                        <rect x='7' y='17' width='3' height='3' rx='0.5' fill='#5B8CFF' opacity='0.6'/>
                        <rect x='14' y='17' width='3' height='3' rx='0.5' fill='#5B8CFF' opacity='0.6'/>
                        <path d='M12 3L4 10H20L12 3Z' stroke='#8B5CF6' strokeWidth='1.5' strokeLinejoin='round' fill='rgba(139, 92, 246, 0.15)'/>
                    </svg>
                </Box>
            </Box>

            {/* Glass card */}
            <Box
                sx={{
                    maxWidth: 460,
                    width: '100%',
                    p: {xs: 3, md: 4},
                    borderRadius: 3,
                    border: '1px solid',
                    borderColor: 'rgba(255, 255, 255, 0.06)',
                    background: 'rgba(27, 31, 42, 0.8)',
                    backdropFilter: 'blur(12px)',
                    textAlign: 'center',
                }}
            >
                <Typography
                    variant='h4'
                    sx={{
                        fontWeight: 700,
                        color: 'text.primary',
                        mb: 1.5,
                        fontSize: {xs: '1.5rem', md: '1.75rem'},
                    }}
                >
                    No venue created yet
                </Typography>
                <Typography
                    variant='body2'
                    color='text.secondary'
                    sx={{
                        mb: 3.5,
                        textAlign: 'center',
                        lineHeight: 1.7,
                        maxWidth: 360,
                        mx: 'auto',
                        fontSize: '0.9rem',
                    }}
                >
                    Create your first venue to start managing floor maps, tables, and reservations.
                </Typography>
                <Button
                    variant='contained'
                    size='large'
                    startIcon={<Add />}
                    onClick={onCreateClick}
                    sx={{
                        minWidth: {xs: '100%', sm: 220},
                        minHeight: 48,
                        fontSize: '0.95rem',
                        fontWeight: 600,
                        borderRadius: 2,
                        background: 'linear-gradient(135deg, #5B8CFF 0%, #7C5CFC 100%)',
                        boxShadow: '0 4px 20px rgba(91, 140, 255, 0.3)',
                        '&:hover': {
                            background: 'linear-gradient(135deg, #4A7AE8 0%, #6B4BEB 100%)',
                            boxShadow: '0 6px 28px rgba(91, 140, 255, 0.45)',
                            transform: 'translateY(-1px)',
                        },
                        transition: 'all 0.2s ease',
                    }}
                >
                    Add new Venue
                </Button>
            </Box>
        </Box>
    );
}

export default VenuesEmptyState;
