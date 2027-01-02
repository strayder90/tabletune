import {Box, Button, Typography} from '@mui/material';
import {alpha} from '@mui/material/styles';
import AdminPanelSettingsOutlined from '@mui/icons-material/AdminPanelSettingsOutlined';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import EmailOutlined from '@mui/icons-material/EmailOutlined';
import PersonOutlined from '@mui/icons-material/PersonOutlined';
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined';
import TimelineOutlined from '@mui/icons-material/TimelineOutlined';
import WorkOutlined from '@mui/icons-material/WorkOutlined';

import DetailRow from '@modules/app/components/DetailRow';
import DetailSection from '@modules/app/components/DetailSection';
import DetailsDialog from '@modules/app/components/DetailsDialog';
import {formatDateTime} from '@utils/date-utils';
import type {StaffMember} from '@modules/staff/types';
import StaffAvatar from '@modules/staff/components/StaffAvatar';
import StaffRoleLabel from '@modules/staff/components/StaffRoleLabel';
import StaffStatusPill from '@modules/staff/components/StaffStatusPill';
import {STATUS_STYLE} from '@modules/staff/styles/staffColors';

interface StaffDetailsModalProps {
    open: boolean;
    onClose: () => void;
    staff: StaffMember | null;
    /** Left out when the viewer may not do that, or the email could not reach this person. */
    onSendPasswordEmail?: () => void;
    isSending?: boolean;
}

const BUTTON_SX = {minHeight: 44, textTransform: 'none'} as const;

const dateWithDot = (date: string | null) => formatDateTime(date).replace(' - ', ' · ');

function StaffDetails({staff}: {staff: StaffMember}) {
    return (
        <>
            <DetailSection divided title='Personal Information' Icon={PersonOutlined}>
                <DetailRow label='First Name' Icon={PersonOutlined}>{staff.firstName}</DetailRow>
                <DetailRow label='Last Name' Icon={BadgeOutlined}>{staff.lastName}</DetailRow>
            </DetailSection>
            <DetailSection divided title='Contact & Role' Icon={WorkOutlined}>
                <DetailRow label='Email' Icon={EmailOutlined}>{staff.email}</DetailRow>
                <DetailRow label='Role' Icon={AdminPanelSettingsOutlined}>
                    <Box sx={({palette}) => ({
                        px: 1.25, py: 0.25, borderRadius: '999px',
                        bgcolor: alpha(palette.primary.main, 0.18), border: `1px solid ${alpha(palette.primary.main, 0.45)}`,
                    })}>
                        <StaffRoleLabel role={staff.role} customRole={staff.customRole} iconColor='primary.main' />
                    </Box>
                </DetailRow>
                <DetailRow label={staff.venueNames && staff.venueNames.length > 1 ? 'Venues' : 'Venue'} Icon={StorefrontOutlined}>
                    {staff.venueNames?.join(', ') || '—'}
                </DetailRow>
            </DetailSection>
            <DetailSection divided title='Status' Icon={TimelineOutlined}>
                <DetailRow label='Current Status' Icon={CheckCircleOutlined} iconColor={STATUS_STYLE[staff.status].dot}>
                    <StaffStatusPill status={staff.status} />
                </DetailRow>
            </DetailSection>
            <DetailSection divided title='Dates' Icon={CalendarMonthOutlined}>
                <DetailRow label='Created' Icon={CalendarMonthOutlined}>{dateWithDot(staff.createdAt)}</DetailRow>
                <DetailRow label='Last Updated' Icon={CalendarMonthOutlined}>{dateWithDot(staff.updatedAt)}</DetailRow>
                <DetailRow label='Created by' Icon={PersonOutlined}>{staff.createdBy || '—'}</DetailRow>
                <DetailRow label='Updated by' Icon={PersonOutlined}>{staff.updatedBy || '—'}</DetailRow>
            </DetailSection>
        </>
    );
}

function StaffDetailsModal({open, onClose, staff, onSendPasswordEmail, isSending = false}: StaffDetailsModalProps): React.JSX.Element {
    return (
        <DetailsDialog
            open={open}
            title={staff ? `${staff.firstName} ${staff.lastName}` : 'Staff details'}
            detail={staff && <StaffRoleLabel role={staff.role} customRole={staff.customRole} iconColor='primary.main' />}
            avatar={staff && <StaffAvatar firstName={staff.firstName} lastName={staff.lastName} />}
            onClose={onClose}
            actions={(
                <>
                    {onSendPasswordEmail && (
                        <Button size='small' variant='outlined' disabled={isSending} onClick={onSendPasswordEmail} sx={{...BUTTON_SX, mr: 'auto'}}>
                            {isSending ? 'Sending…' : 'Resend password setup email'}
                        </Button>
                    )}
                    <Button size='small' onClick={onClose} variant='outlined' sx={BUTTON_SX}>Close</Button>
                </>
            )}
        >
            {staff ? <StaffDetails staff={staff} /> : (
                <Typography variant='body2' color='text.secondary'>No staff member selected.</Typography>
            )}
        </DetailsDialog>
    );
}

export default StaffDetailsModal;
