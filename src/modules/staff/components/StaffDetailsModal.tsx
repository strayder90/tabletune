import type {ReactNode} from 'react';
import {Box, Button, Dialog, DialogActions, DialogContent, Stack, Typography} from '@mui/material';
import {alpha} from '@mui/material/styles';
import type {SvgIconComponent} from '@mui/icons-material';
import {
    AdminPanelSettingsOutlined,
    BadgeOutlined,
    CalendarMonthOutlined,
    CheckCircleOutlined,
    EmailOutlined,
    PersonOutlined,
    StorefrontOutlined,
    TimelineOutlined,
    WorkOutlined,
} from '@mui/icons-material';

import {dialogSlotProps} from '@constants';
import {formatDateTime} from '@utils/date-utils';
import type {StaffMember} from '@modules/staff/types';
import StaffDialogHeader from '@modules/staff/components/StaffDialogHeader';
import StaffRoleLabel from '@modules/staff/components/StaffRoleLabel';
import StaffStatusPill from '@modules/staff/components/StaffStatusPill';
import {STATUS_STYLE} from '@modules/staff/styles/staffColors';
import {staffDialogSx} from '@modules/staff/styles/staffDialog.styles';

interface StaffDetailsModalProps {
    open: boolean;
    onClose: () => void;
    staff: StaffMember | null;
}

const dateWithDot = (date: string | null) => formatDateTime(date).replace(' - ', ' · ');

function Section({title, Icon, children}: {title: string; Icon: SvgIconComponent; children: ReactNode}) {
    return (
        <Box sx={{px: 1.75, py: 1, borderRadius: '14px', border: 1, borderColor: 'borderPrimary', bgcolor: 'glassBackground'}}>
            <Stack direction='row' spacing={1.5} sx={{alignItems: 'center', mb: 0.5, color: 'primary.main'}}>
                <Icon sx={{fontSize: 20}} />
                <Typography component='h3' sx={{fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase'}}>{title}</Typography>
            </Stack>
            {children}
        </Box>
    );
}

function InfoRow({label, Icon, iconColor = 'primary.main', children}: {label: string; Icon: SvgIconComponent; iconColor?: string; children: ReactNode}) {
    return (
        <Stack direction='row' spacing={1.5} sx={{alignItems: 'center', '&:last-of-type > .info-row': {borderBottom: 0}}}>
            <Icon sx={{fontSize: 20, color: iconColor}} />
            <Stack className='info-row' direction='row' spacing={2} sx={{
                flex: 1, minWidth: 0, minHeight: 33, py: 0.25, alignItems: 'center', justifyContent: 'space-between',
                borderBottom: 1, borderColor: 'glassBorder',
            }}>
                <Typography variant='body2' sx={{color: 'text.secondary', flexShrink: 0}}>{label}</Typography>
                <Typography component='div' variant='body2' sx={{textAlign: 'right', minWidth: 0, overflowWrap: 'anywhere'}}>{children}</Typography>
            </Stack>
        </Stack>
    );
}

function StaffDetails({staff}: {staff: StaffMember}) {
    return (
        <Stack spacing={1}>
            <Section title='Personal Information' Icon={PersonOutlined}>
                <InfoRow label='First Name' Icon={PersonOutlined}>{staff.firstName}</InfoRow>
                <InfoRow label='Last Name' Icon={BadgeOutlined}>{staff.lastName}</InfoRow>
            </Section>
            <Section title='Contact & Role' Icon={WorkOutlined}>
                <InfoRow label='Email' Icon={EmailOutlined}>{staff.email}</InfoRow>
                <InfoRow label='Role' Icon={AdminPanelSettingsOutlined}>
                    <Box sx={({palette}) => ({
                        px: 1.25, py: 0.25, borderRadius: '999px',
                        bgcolor: alpha(palette.primary.main, 0.18), border: `1px solid ${alpha(palette.primary.main, 0.45)}`,
                    })}>
                        <StaffRoleLabel role={staff.role} iconColor='primary.main' />
                    </Box>
                </InfoRow>
                <InfoRow label={staff.venueNames && staff.venueNames.length > 1 ? 'Venues' : 'Venue'} Icon={StorefrontOutlined}>
                    {staff.venueNames?.join(', ') || '—'}
                </InfoRow>
            </Section>
            <Section title='Status' Icon={TimelineOutlined}>
                <InfoRow label='Current Status' Icon={CheckCircleOutlined} iconColor={STATUS_STYLE[staff.status].dot}>
                    <StaffStatusPill status={staff.status} />
                </InfoRow>
            </Section>
            <Section title='Dates' Icon={CalendarMonthOutlined}>
                <InfoRow label='Created' Icon={CalendarMonthOutlined}>{dateWithDot(staff.createdAt)}</InfoRow>
                <InfoRow label='Last Updated' Icon={CalendarMonthOutlined}>{dateWithDot(staff.updatedAt)}</InfoRow>
                <InfoRow label='Created by' Icon={PersonOutlined}>{staff.createdBy || '—'}</InfoRow>
                <InfoRow label='Updated by' Icon={PersonOutlined}>{staff.updatedBy || '—'}</InfoRow>
            </Section>
        </Stack>
    );
}

function StaffDetailsModal({open, onClose, staff}: StaffDetailsModalProps): React.JSX.Element {
    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth='xs'
            fullWidth
            slotProps={dialogSlotProps}
            sx={staffDialogSx(444)}
        >
            {staff && (
                <StaffDialogHeader
                    title={`${staff.firstName} ${staff.lastName}`}
                    detail={<StaffRoleLabel role={staff.role} iconColor='primary.main' />}
                    staff={staff}
                    closeLabel='Close details'
                    onClose={onClose}
                />
            )}
            <DialogContent dividers sx={{px: 1.5, py: 1.25, borderColor: 'borderPrimary'}}>
                {staff ? <StaffDetails staff={staff} /> : (
                    <Typography variant='body2' color='text.secondary'>No staff member selected.</Typography>
                )}
            </DialogContent>
            <DialogActions sx={{px: 2, py: 1.25}}>
                <Button size='small' onClick={onClose} variant='outlined'>
                    Close
                </Button>
            </DialogActions>
        </Dialog>
    );
}

export default StaffDetailsModal;
