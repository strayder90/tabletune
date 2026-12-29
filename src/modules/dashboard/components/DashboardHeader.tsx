import {
    Box,
    Button,
    Chip,
    IconButton,
    Paper,
    Stack,
    Typography,
} from '@mui/material';
import MenuOutlinedIcon from '@mui/icons-material/MenuOutlined';

import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {useActiveVenue} from '@/hooks/useActiveVenue';
import type {DashboardHeaderProps} from '@modules/dashboard/types';

function DashboardHeader({
    welcomeMessage,
    userName,
    dateLabel,
    onLogout,
    isLoggingOut,
}: DashboardHeaderProps): React.JSX.Element {
    const {openDrawer} = useDrawer();
    const {name: activeVenueName = ''} = useActiveVenue();

    return (
        <Paper
            elevation={0}
            sx={({palette}) => ({
                p: {xs: 2.5, md: 3},
                borderRadius: 3,
                border: '1px solid',
                borderColor: 'glassBorder',
                background: `linear-gradient(155deg, ${palette.backgroundSurfaceLight} 0%, ${palette.backgroundSurface} 75%)`,
                backdropFilter: 'blur(6px)',
                boxShadow: palette.mode === 'light' ? '0 4px 16px rgba(28, 54, 105, 0.07)' : '0 18px 34px rgba(0, 0, 0, 0.35)',
            })}
        >
            <Stack
                direction={{xs: 'column', md: 'row'}}
                spacing={2}
                sx={{
                    justifyContent: 'space-between',
                    alignItems: {xs: 'flex-start', md: 'center'},
                }}
            >
                <Box>
                    <Typography variant='subtitle2' sx={{color: 'text.secondary'}}>
                        {welcomeMessage}
                    </Typography>
                    <Typography variant='h5' sx={{color: 'text.primary', fontWeight: 700}}>
                        {userName}
                    </Typography>
                </Box>

                <Typography sx={{fontSize: '1.75rem', fontWeight: 600, color: 'beige.main'}}>
                    {activeVenueName}
                </Typography>

                {/* Date + logout — hidden on desktop */}
                <Box sx={{display: {xs: 'block', md: 'none'}}}>
                    <Stack
                        spacing={1.15}
                        sx={{
                            display: {md: 'flex'},
                            alignItems: {xs: 'flex-start', md: 'flex-end'},
                            width: {xs: '100%', md: 'auto'},
                        }}
                    >
                        <Box sx={{textAlign: {xs: 'left', md: 'right'}}}>
                            <Chip
                                size='small'
                                label={dateLabel}
                                sx={{
                                    color: 'text.secondary',
                                    backgroundColor: 'glassBackground',
                                    border: '1px solid',
                                    borderColor: 'glassBorder',
                                }}
                            />
                        </Box>

                        <Stack
                            direction='row'
                            spacing={1.1}
                            sx={{
                                alignItems: 'center',
                                flexWrap: 'wrap',
                                justifyContent: {xs: 'flex-start', md: 'flex-end'},
                            }}
                        >
                            <Button
                                variant='contained'
                                onClick={() => {
                                    void onLogout();
                                }}
                                disabled={isLoggingOut}
                                sx={{
                                    px: 2,
                                    minHeight: 30,
                                    textTransform: 'none',
                                    fontWeight: 600,
                                    borderRadius: 2,
                                    backgroundColor: 'primary.main',
                                    '&:hover': {
                                        backgroundColor: 'primaryHover',
                                    },
                                }}
                            >
                                {isLoggingOut ? 'Logging out...' : 'Log Out'}
                            </Button>
                        </Stack>
                    </Stack>
                </Box>

                {/* Drawer trigger */}
                <Box sx={{display: 'flex', alignItems: 'center'}}>
                    <IconButton aria-label='Open navigation' onClick={openDrawer} sx={{color: 'text.secondary'}}>
                        <MenuOutlinedIcon />
                    </IconButton>
                </Box>
            </Stack>
        </Paper>
    );
}

export default DashboardHeader;
