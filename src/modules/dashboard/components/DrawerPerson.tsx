import {useMemo} from 'react';
import {Box, Chip, Divider, IconButton, Stack, Typography} from '@mui/material';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import CloseRounded from '@mui/icons-material/CloseRounded';
import EmailOutlined from '@mui/icons-material/EmailOutlined';
import GppGoodOutlined from '@mui/icons-material/GppGoodOutlined';
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined';

import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useSignedInPerson} from '@/hooks/useSignedInPerson';
import {DrawerHeaderBox} from '@modules/dashboard/styles/NavigationDrawer.styles';
import {formatOperationsDate, getGreeting} from '@modules/dashboard/utils/dashboardEvents';

/** A long address wraps instead of being cut off. */
const chipSx = {
    height: 'auto', minHeight: 26, maxWidth: '100%', color: 'text.secondary', bgcolor: 'glassBackground',
    border: '1px solid', borderColor: 'glassBorder',
    '& .MuiChip-icon': {color: 'primary.main'},
    '& .MuiChip-label': {py: 0.25, whiteSpace: 'normal', overflowWrap: 'anywhere'},
} as const;

/** The top of the menu: who is signed in, in which venue and with which role. */
function DrawerPerson({onClose}: {onClose: () => void}) {
    const now = useMemo(() => new Date(), []);
    const {name, email, role} = useSignedInPerson();
    const {name: venue} = useActiveVenue();

    return (
        <DrawerHeaderBox>
            <Stack direction='row' sx={{justifyContent: 'space-between', alignItems: 'flex-start'}}>
                <Box component='section' aria-label='Signed in as' sx={{minWidth: 0}}>
                    <Typography variant='subtitle2' sx={{color: 'text.secondary'}}>{getGreeting(now)}</Typography>
                    <Typography variant='h5' sx={{color: 'text.primary', fontWeight: 700, overflowWrap: 'anywhere', mb: 1}}>{name}</Typography>
                    <Stack spacing={0.75} sx={{alignItems: 'flex-start'}}>
                        {email && <Chip size='small' icon={<EmailOutlined />} label={email} sx={chipSx} />}
                        <Chip size='small' icon={<CalendarMonthOutlined />} label={formatOperationsDate(now)} sx={chipSx} />
                        {role && <Chip size='small' icon={<GppGoodOutlined />} label={role} sx={chipSx} />}
                        {venue && <Chip size='small' icon={<StorefrontOutlined />} label={venue} sx={chipSx} />}
                    </Stack>
                </Box>
                <IconButton aria-label='Close menu' onClick={onClose} sx={{color: 'text.secondary', bgcolor: 'action.hover'}}>
                    <CloseRounded />
                </IconButton>
            </Stack>
            <Divider sx={{mt: 2}} />
        </DrawerHeaderBox>
    );
}

export default DrawerPerson;
