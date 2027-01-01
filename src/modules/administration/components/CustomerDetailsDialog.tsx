import {Button, Typography, useTheme} from '@mui/material';
import AlternateEmailRounded from '@mui/icons-material/AlternateEmailRounded';
import ApartmentRounded from '@mui/icons-material/ApartmentRounded';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import ContactMailOutlined from '@mui/icons-material/ContactMailOutlined';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import EditNoteOutlined from '@mui/icons-material/EditNoteOutlined';
import EmailOutlined from '@mui/icons-material/EmailOutlined';
import EuroRounded from '@mui/icons-material/EuroRounded';
import HourglassBottomRounded from '@mui/icons-material/HourglassBottomRounded';
import PersonOutlined from '@mui/icons-material/PersonOutlined';
import ScheduleRounded from '@mui/icons-material/ScheduleRounded';
import WorkspacePremiumOutlined from '@mui/icons-material/WorkspacePremiumOutlined';

import PaymentHistory from '@modules/administration/components/PaymentHistory';
import {useAccessColors} from '@modules/administration/hooks/useAccessColors';
import type {AskForAction, Customer, CustomerAction} from '@modules/administration/types';
import {ACTION_ICONS, ACTION_LABELS} from '@modules/administration/utils/customerActions';
import {ACCESS_LABELS, formatPlanPrice, getCustomerActions, getPlan, needsWelcome} from '@modules/administration/utils/customers';
import DetailRow from '@modules/app/components/DetailRow';
import DetailSection from '@modules/app/components/DetailSection';
import DetailsDialog from '@modules/app/components/DetailsDialog';
import GradientAvatar from '@modules/app/components/GradientAvatar';
import StatusPill from '@modules/app/components/StatusPill';
import {formatDateMedium, formatDateTime} from '@/utils/date-utils';
import {getTrialEnd} from '@/utils/organizationAccess';
import {getDeletionWindow} from '@/utils/organizationDeletion';
import {getTeamLoginDomain} from '@/utils/teamLogin';
import {formButtonSx} from '@utils/mui/formButtonSx';

interface CustomerDetailsDialogProps {
    open: boolean;
    customer: Customer;
    onClose: () => void;
    onAction: AskForAction;
}

/** Three buttons with two icons only just fit on a phone, so there everything is tighter, and the words shrink with the screen. */
const actionButtonSx = {
    ...formButtonSx,
    fontSize: 'clamp(0.8rem, 3.95vw, 0.9rem)',
    minWidth: {xs: 44, sm: 64},
    px: {xs: 0.75, sm: 1.5},
    whiteSpace: 'nowrap',
    '& .MuiButton-startIcon': {ml: {xs: 0, sm: -0.5}, mr: {xs: 0.5, sm: 1}, '& > svg': {fontSize: {xs: 16, sm: 18}}},
} as const;

/** The button on the left has a short word, and leaves the room for an icon to the others on a phone. */
const leftButtonSx = {mr: 'auto', '& .MuiButton-startIcon': {display: {xs: 'none', sm: 'inherit'}}} as const;

function buttonLook(action: CustomerAction) {
    if (action === 'activate') return {variant: 'outlined'} as const;

    if (action === 'recordPayment') return {variant: 'outlined', color: 'success'} as const;

    return action === 'pause'
        ? {variant: 'outlined', color: 'warning', sx: leftButtonSx} as const
        : {variant: 'outlined', sx: {color: 'text.primary', borderColor: 'borderLight', ...(action === 'resume' && leftButtonSx)}} as const;
}

function CustomerDetailsDialog({open, customer, onClose, onAction}: CustomerDetailsDialogProps) {
    const {palette} = useTheme();
    const colors = useAccessColors();
    const {organization, owner, ownerName, access, accessLabel} = customer;
    const {plan, billingPeriod, requestedPlan, planContact, planMessage, deletionRequestedAt, deletionReason} = organization;
    // Only the menu of the list offers the emails, which have no room here, and deleting, which is never a next step.
    const [leftButton, ...buttons] = getCustomerActions(customer).filter((action) => action !== 'sendPasswordEmail' && action !== 'welcome' && action !== 'delete').map((action) => {
        const {sx, ...look} = {sx: {}, ...buttonLook(action)};
        const {Icon} = ACTION_ICONS[action];

        return (
            <Button key={action} {...look} startIcon={<Icon />} onClick={() => onAction(customer, action)}
                sx={{...actionButtonSx, ...sx}}>
                {ACTION_LABELS[action]}
            </Button>
        );
    });
    const planPill = (name: string) => <StatusPill label={name} color={palette.beige.main} Icon={WorkspacePremiumOutlined} />;

    return (
        <DetailsDialog
            open={open}
            title={organization.name}
            detail={accessLabel}
            avatar={<GradientAvatar>{organization.name.slice(0, 2).toUpperCase()}</GradientAvatar>}
            onClose={onClose}
            // Four buttons need more room than the other details windows have.
            maxWidth={520}
            actions={(
                <>
                    {leftButton}
                    <Button variant='outlined' onClick={onClose} sx={{
                        ...actionButtonSx, color: 'text.primary', borderColor: 'borderLight',
                        // A phone has no room for a fourth button. The cross at the top closes the window there.
                        display: {xs: buttons.length > 1 ? 'none' : 'inline-flex', sm: 'inline-flex'},
                    }}>
                        Close
                    </Button>
                    {buttons}
                </>
            )}
        >
            <DetailSection divided title='Access' Icon={HourglassBottomRounded}>
                <DetailRow label='Status' Icon={CheckCircleOutlined}><StatusPill label={ACCESS_LABELS[access]} color={colors[access]} /></DetailRow>
                {plan && <DetailRow label='Plan' Icon={WorkspacePremiumOutlined}>{planPill(getPlan(plan).name)}</DetailRow>}
                {plan && !requestedPlan && <DetailRow label='Price' Icon={EuroRounded}>{formatPlanPrice(plan, billingPeriod)}</DetailRow>}
                {requestedPlan && <DetailRow label='Requested plan' Icon={WorkspacePremiumOutlined}>{planPill(getPlan(requestedPlan).name)}</DetailRow>}
                {requestedPlan && <DetailRow label='Requested price' Icon={EuroRounded}>{formatPlanPrice(requestedPlan, billingPeriod)}</DetailRow>}
                <DetailRow label='Trial started' Icon={CalendarMonthOutlined}>{formatDateMedium(organization.trialStartedAt)}</DetailRow>
                <DetailRow label='Trial ends' Icon={CalendarMonthOutlined}>{formatDateMedium(getTrialEnd(organization))}</DetailRow>
            </DetailSection>
            {deletionRequestedAt && (
                <DetailSection divided title='The owner wants it deleted' Icon={DeleteOutlined}>
                    <DetailRow label='Delete from' Icon={HourglassBottomRounded}>{formatDateTime(getDeletionWindow(deletionRequestedAt).from)}</DetailRow>
                    {deletionReason && <DetailRow label='Reason' Icon={EditNoteOutlined}>{deletionReason}</DetailRow>}
                </DetailSection>
            )}
            <PaymentHistory customer={customer} onRemove={(payment) => onAction(customer, 'removePayment', payment)} />
            <DetailSection divided title='Owner' Icon={PersonOutlined}>
                <DetailRow label='Name' Icon={PersonOutlined}>{ownerName}</DetailRow>
                <DetailRow label='Email' Icon={EmailOutlined}>{owner?.email ?? '—'}</DetailRow>
                {planContact && <DetailRow label='Payment details to' Icon={ContactMailOutlined}>{planContact}</DetailRow>}
            </DetailSection>
            {planMessage && (
                <DetailSection title='Message with the plan request' Icon={EditNoteOutlined}>
                    <Typography variant='body2' sx={{py: 0.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'}}>{planMessage}</Typography>
                </DetailSection>
            )}
            <DetailSection divided title='Organization' Icon={ApartmentRounded}>
                <DetailRow label='Team logins' Icon={AlternateEmailRounded}>{`name@${getTeamLoginDomain(organization.slug)}`}</DetailRow>
                <DetailRow label='Request sent' Icon={ScheduleRounded}>{formatDateMedium(organization.requestedAt)}</DetailRow>
                <DetailRow label='Approved' Icon={CheckCircleOutlined}>{formatDateMedium(organization.createdAt)}</DetailRow>
                <DetailRow label='Welcome message' Icon={EmailOutlined}>
                    {needsWelcome(customer) ? 'Not sent yet' : formatDateMedium(organization.welcomeSentAt)}
                </DetailRow>
            </DetailSection>
        </DetailsDialog>
    );
}

export default CustomerDetailsDialog;
