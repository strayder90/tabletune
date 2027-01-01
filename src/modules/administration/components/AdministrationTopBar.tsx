import {Avatar, Box, ButtonBase, Stack, Typography} from '@mui/material';

import {getInitials} from '@modules/administration/components/CustomerAvatar';
import CustomerSearch from '@modules/administration/components/CustomerSearch';
import NotificationsMenu from '@modules/administration/components/NotificationsMenu';
import type {Customer} from '@modules/administration/types';
import type {AttentionItem} from '@modules/administration/utils/attention';
import AppLogo from '@modules/app/components/AppLogo';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';

interface AdministrationTopBarProps {
    isPhone: boolean;
    customers: readonly Customer[];
    isLoading: boolean;
    attention: readonly AttentionItem[];
    isAttentionIncomplete: boolean;
    onOpenCustomer: (customer: Customer) => void;
    onSearchOwners: (search: string) => void;
}

/** Logo, search, notifications and account, above every tab of Administration. */
function AdministrationTopBar({isPhone, customers, isLoading, attention, isAttentionIncomplete, onOpenCustomer, onSearchOwners}: AdministrationTopBarProps) {
    const {toggleDrawer} = useDrawer();
    const user = useAppSelector(selectUser);
    const name = user?.name?.trim() || user?.email?.split('@')[0] || 'Admin';

    return (
        <Stack direction='row' sx={{position: 'relative', alignItems: 'center', minHeight: 48, mb: {xs: 1, md: 1.5}, gap: {xs: 1, md: 1.5}}}>
            <Stack direction='row' spacing={1} sx={{alignItems: 'center', mr: 'auto', minWidth: 0}}>
                {/* The picture has a wide glow around the letters. */}
                <AppLogo alt='' sx={{width: 52, height: 52, m: '-4px -6px -4px -10px', flexShrink: 0}} />
                <Typography component='span' sx={{fontSize: {xs: 'clamp(0.85rem, 4.2vw, 1.05rem)', md: '1.2rem'}, fontWeight: 700, letterSpacing: '-0.01em', whiteSpace: 'nowrap'}}>
                    TableTune
                    {!isPhone && <Box component='span' sx={{color: 'textMuted', fontWeight: 500}}>{' / Admin'}</Box>}
                </Typography>
            </Stack>
            <CustomerSearch isCompact={isPhone} customers={customers} isLoading={isLoading} onOpen={onOpenCustomer} onSearchOwners={onSearchOwners} />
            <NotificationsMenu items={attention} isIncomplete={isAttentionIncomplete} />
            {/* The sidebar has the name, the theme and Log Out. */}
            <ButtonBase
                aria-label={`Account of ${name}`}
                onClick={toggleDrawer}
                sx={{borderRadius: '50%', flexShrink: 0, '&.Mui-focusVisible': {outline: '2px solid', outlineColor: 'primary.light', outlineOffset: 2}}}
            >
                <Avatar sx={{width: 44, height: 44, fontSize: '0.9375rem', fontWeight: 700, color: 'common.white', background: ({palette}) => palette.gradientPrimary}}>
                    {getInitials(name)}
                </Avatar>
            </ButtonBase>
        </Stack>
    );
}

export default AdministrationTopBar;
