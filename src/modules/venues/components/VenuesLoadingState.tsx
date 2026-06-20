import {Box, Card, Container, Grid, Paper, Skeleton, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow} from '@mui/material';

import type {VenuesLoadingStateProps} from '../types';

function VenuesLoadingState({count = 3, isEmpty = false}: VenuesLoadingStateProps) {
    // ── Empty-state skeleton (mimics VenuesEmptyState layout) ──
    if (isEmpty) {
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
                {/* Decorative gradient glow (static) */}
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

                {/* Decorative icon container (static) */}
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
                    }}
                >
                    <Skeleton variant='circular' width={52} height={52} />
                </Box>

                {/* Glass card skeleton */}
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
                    <Skeleton variant='text' width={220} height={36} sx={{mb: 1.5, mx: 'auto'}} />
                    <Skeleton variant='text' width='80%' height={18} sx={{mb: 0.5, mx: 'auto'}} />
                    <Skeleton variant='text' width='60%' height={18} sx={{mb: 3.5, mx: 'auto'}} />
                    <Skeleton variant='rounded' width={220} height={48} sx={{borderRadius: 2, mx: 'auto'}} />
                </Box>
            </Box>
        );
    }

    // ── Table skeleton (original) ──
    const desktopSkeleton = (
        <TableContainer component={Paper} sx={{display: {xs: 'none', md: 'block'}}}>
            <Table>
                <TableHead>
                    <TableRow
                        sx={{
                            bgcolor: 'rgba(37, 43, 56, 0.6)',
                            '& th:first-of-type': {pl: 3},
                            '& th:last-of-type': {pr: 3},
                        }}
                    >
                        <TableCell sx={{fontWeight: 600, color: 'text.secondary', fontSize: '0.75rem', letterSpacing: '0.5px', textTransform: 'uppercase'}}>
                            Venue Name
                        </TableCell>
                        <TableCell sx={{fontWeight: 600, color: 'text.secondary', fontSize: '0.75rem', letterSpacing: '0.5px', textTransform: 'uppercase'}}>
                            Type
                        </TableCell>
                        <TableCell sx={{fontWeight: 600, color: 'text.secondary', fontSize: '0.75rem', letterSpacing: '0.5px', textTransform: 'uppercase', display: {xs: 'none', md: 'table-cell'}}}>
                            Address
                        </TableCell>
                        <TableCell sx={{fontWeight: 600, color: 'text.secondary', fontSize: '0.75rem', letterSpacing: '0.5px', textTransform: 'uppercase'}}>
                            Created
                        </TableCell>
                        <TableCell sx={{width: 40}} />
                    </TableRow>
                </TableHead>
                <TableBody>
                    {[...Array(count)].map((_, i) => (
                        <TableRow key={i}>
                            <TableCell><Skeleton variant='text' /></TableCell>
                            <TableCell><Skeleton variant='text' width={80} /></TableCell>
                            <TableCell sx={{display: {xs: 'none', md: 'table-cell'}}}><Skeleton variant='text' /></TableCell>
                            <TableCell><Skeleton variant='text' width={90} /></TableCell>
                            <TableCell><Skeleton variant='text' width={20} /></TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </TableContainer>
    );

    const mobileSkeleton = (
        <Grid container spacing={2} sx={{display: {xs: 'flex', md: 'none'}}}>
            {[...Array(count)].map((_, i) => (
                <Grid key={i} size={{xs: 12}}>
                    <Card sx={{p: 3}}>
                        <Skeleton variant='rectangular' height={120} sx={{borderRadius: 1}} />
                    </Card>
                </Grid>
            ))}
        </Grid>
    );

    return (
        <Box
            sx={{
                minHeight: '100vh',
                background: 'radial-gradient(ellipse at 50% 0%, rgba(91, 140, 255, 0.03) 0%, transparent 60%)',
            }}
        >
            <Container maxWidth='lg' sx={{py: {xs: 3, md: 4}}}>
                <Stack
                    direction={{xs: 'column', md: 'row'}}
                    sx={{
                        justifyContent: 'space-between',
                        alignItems: {xs: 'flex-start', md: 'center'},
                        mb: 3,
                        gap: {xs: 2, md: 0},
                    }}
                >
                    <Box sx={{width: {xs: '100%', md: 'auto'}}}>
                        <Skeleton variant='text' width={140} height={32} />
                        <Skeleton variant='text' width={200} height={20} sx={{mt: 0.5}} />
                    </Box>
                    <Skeleton variant='rounded' width={130} height={40} sx={{borderRadius: 1.5}} />
                </Stack>

                {desktopSkeleton}
                {mobileSkeleton}
            </Container>
        </Box>
    );
}

export default VenuesLoadingState;
