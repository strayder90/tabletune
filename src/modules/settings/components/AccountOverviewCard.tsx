import {Stack, Typography} from '@mui/material';
import ApartmentOutlined from '@mui/icons-material/ApartmentOutlined';
import CalendarTodayOutlined from '@mui/icons-material/CalendarTodayOutlined';
import EmailOutlined from '@mui/icons-material/EmailOutlined';
import GppGoodOutlined from '@mui/icons-material/GppGoodOutlined';

import {resolveRoleLabel} from '@modules/settings/constants/accountLabels';
import {tintedTextSx} from '@modules/settings/styles/GradientPanel.styles';
import {settingsDividedRowSx} from '@modules/settings/styles/Settings.styles';
import {displayText, displayVenueList} from '@modules/settings/utils/profileDisplay';
import type {AccountOverviewCardProps, OverviewRowProps} from '@modules/settings/types';

/**
 * One read-only label/value pair behind its icon.
 *
 * Stacked on mobile, a two-column row from `sm` up, with a fixed label column so
 * the values line up — the same reading order a table would give, without the
 * table's markup (and without a table on a phone).
 */
function OverviewRow({label, Icon, value, divided = false}: OverviewRowProps): React.JSX.Element {
    return (
        <Stack direction='row' spacing={{xs: 1.5, sm: 2}} sx={{alignItems: 'center', ...settingsDividedRowSx(divided)}}>
            <Icon aria-hidden sx={{fontSize: 24, color: 'primary.main'}} />
            <Stack direction={{xs: 'column', sm: 'row'}} spacing={{xs: 0.25, sm: 2}} sx={{flex: 1, minWidth: 0}}>
                <Typography variant='body2' sx={[tintedTextSx, {width: {sm: 160}, flexShrink: 0}]}>{label}</Typography>
                <Typography variant='body2' sx={{minWidth: 0, overflowWrap: 'anywhere'}}>{value}</Typography>
            </Stack>
        </Stack>
    );
}

/**
 * The read-only half of the Account surface: email, role, organization and
 * assigned venues.
 *
 * Deliberately pure — the profile document stores ids only, so the page resolves
 * the organization name and venue names and hands them in. Absent values render
 * the shared em-dash placeholder (never an empty row), and an unrecognised role
 * cannot occur: `USER_ROLE_LABELS` is exhaustive over `UserRole`.
 *
 * These fields are read-only by design: the Account page shows the email
 * read-only and no settings page currently changes it; role / organization /
 * venues are never self-service.
 */
function AccountOverviewCard({user, customRoleName, organizationName, venueNames}: AccountOverviewCardProps): React.JSX.Element {
    return (
        <Stack spacing={1.5}>
            <OverviewRow Icon={EmailOutlined} label='Email' value={displayText(user.email)} />
            <OverviewRow divided Icon={GppGoodOutlined} label='Role' value={customRoleName ?? resolveRoleLabel(user.role)} />
            <OverviewRow divided Icon={ApartmentOutlined} label='Organization' value={displayText(organizationName)} />
            <OverviewRow
                divided
                Icon={CalendarTodayOutlined}
                label='Assigned venues'
                value={displayVenueList(venueNames ? [...venueNames] : undefined)}
            />
        </Stack>
    );
}

export default AccountOverviewCard;
