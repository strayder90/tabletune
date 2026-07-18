import {Box, Card, Container, Grid, Paper, Skeleton, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow} from '@mui/material';

import type {VenuesLoadingStateProps} from '@modules/venues/types';

function VenuesLoadingState({count = 3, isEmpty = false}: VenuesLoadingStateProps) {
    // ── Empty-state skeleton (mimics VenuesOnboarding layout) ──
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
                }}
            >
                <Skeleton variant='text' width={320} height={40} sx={{mb: 1, mx: 'auto'}} />
                <Skeleton variant='text' width={220} height={20} sx={{mb: 2, mx: 'auto'}} />
                <Box sx={{width: '100%', maxWidth: 860, mx: 'auto'}}>
                    <Skeleton variant='rounded' width='100%' height={2} sx={{mb: 3}} />
                </Box>
                <Box sx={{width: '100%', maxWidth: 860, mx: 'auto', textAlign: 'center', mb: 3}}>
                    <Skeleton variant='text' width={160} height={18} sx={{mb: 1, mx: 'auto'}} />
                    <Skeleton variant='rounded' width='100%' height={8} sx={{borderRadius: 1}} />
                </Box>
                <Box sx={{width: '100%', maxWidth: 860, mx: 'auto'}}>
                    <Grid container spacing={3}>
                        {[1, 2, 3, 4].map(i => (
                            <Grid key={i} size={{xs: 12, sm: 6}}>
                                <Card sx={{p: 3, height: 200, display: 'flex', flexDirection: 'column', gap: 1}}>
                                    <Skeleton variant='rectangular' width={60} height={20} sx={{borderRadius: 1}} />
                                    <Skeleton variant='circular' width={40} height={40} />
                                    <Skeleton variant='text' width='70%' />
                                    <Skeleton variant='text' width='100%' />
                                </Card>
                            </Grid>
                        ))}
                    </Grid>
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
