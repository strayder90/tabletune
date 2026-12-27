import {Button, useTheme} from '@mui/material';
import AlternateEmailRounded from '@mui/icons-material/AlternateEmailRounded';
import ApartmentRounded from '@mui/icons-material/ApartmentRounded';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import EmailOutlined from '@mui/icons-material/EmailOutlined';
import HourglassBottomRounded from '@mui/icons-material/HourglassBottomRounded';
import PersonOutlined from '@mui/icons-material/PersonOutlined';
import ScheduleRounded from '@mui/icons-material/ScheduleRounded';
import WorkspacePremiumOutlined from '@mui/icons-material/WorkspacePremiumOutlined';

import {useAccessColors} from '@modules/administration/hooks/useAccessColors';
import type {AskForAction, Customer, CustomerAction} from '@modules/administration/types';
import {ACTION_LABELS} from '@modules/administration/utils/customerActions';
import {ACCESS_LABELS, getCustomerActions, getPlan} from '@modules/administration/utils/customers';
import DetailRow from '@modules/app/components/DetailRow';
import DetailSection from '@modules/app/components/DetailSection';
import DetailsDialog from '@modules/app/components/DetailsDialog';
import GradientAvatar from '@modules/app/components/GradientAvatar';
import StatusPill from '@modules/app/components/StatusPill';
import {formatDateMedium} from '@/utils/date-utils';
import {getTrialEnd} from '@/utils/organizationAccess';
import {getTeamLoginDomain} from '@/utils/teamLogin';
import {formButtonSx} from '@utils/mui/formButtonSx';

interface CustomerDetailsDialogProps {
    open: boolean;
    customer: Customer;
    onClose: () => void;
    onAction: AskForAction;
}

function buttonLook(action: CustomerAction) {
    if (action === 'activate') return {variant: 'contained'} as const;

    return action === 'pause'
        ? {variant: 'outlined', color: 'warning', sx: {mr: 'auto'}} as const
        : {variant: 'outlined', sx: {color: 'text.primary', borderColor: 'borderLight', ...(action === 'resume' && {mr: 'auto'})}} as const;
}

function CustomerDetailsDialog({open, customer, onClose, onAction}: CustomerDetailsDialogProps) {
    const {palette} = useTheme();
    const colors = useAccessColors();
    const {organization, owner, ownerName, access, accessLabel} = customer;
    const {plan, requestedPlan} = organization;
    const planPill = (name: string) => <StatusPill label={name} color={palette.beige.main} Icon={WorkspacePremiumOutlined} />;

    return (
        <DetailsDialog
            open={open}
            title={organization.name}
            detail={accessLabel}
            avatar={<GradientAvatar>{organization.name.slice(0, 2).toUpperCase()}</GradientAvatar>}
            onClose={onClose}
            // The email has no room here; the menu of the list offers it.
            actions={getCustomerActions(customer).filter((action) => action !== 'sendPasswordEmail').map((action) => {
                const {sx, ...look} = {sx: {}, ...buttonLook(action)};

                return (
                    <Button key={action} {...look} onClick={() => onAction(customer, action)} sx={{...formButtonSx, px: 1.5, whiteSpace: 'nowrap', ...sx}}>
                        {ACTION_LABELS[action]}
                    </Button>
                );
            })}
        >
            <DetailSection divided title='Access' Icon={HourglassBottomRounded}>
                <DetailRow label='Status' Icon={CheckCircleOutlined}><StatusPill label={ACCESS_LABELS[access]} color={colors[access]} /></DetailRow>
                {plan && <DetailRow label='Plan' Icon={WorkspacePremiumOutlined}>{planPill(getPlan(plan).name)}</DetailRow>}
                {requestedPlan && <DetailRow label='Requested plan' Icon={WorkspacePremiumOutlined}>{planPill(getPlan(requestedPlan).name)}</DetailRow>}
                <DetailRow label='Trial started' Icon={CalendarMonthOutlined}>{formatDateMedium(organization.trialStartedAt)}</DetailRow>
                <DetailRow label='Trial ends' Icon={CalendarMonthOutlined}>{formatDateMedium(getTrialEnd(organization))}</DetailRow>
            </DetailSection>
            <DetailSection divided title='Owner' Icon={PersonOutlined}>
                <DetailRow label='Name' Icon={PersonOutlined}>{ownerName}</DetailRow>
                <DetailRow label='Email' Icon={EmailOutlined}>{owner?.email ?? '—'}</DetailRow>
            </DetailSection>
            <DetailSection divided title='Organization' Icon={ApartmentRounded}>
                <DetailRow label='Team logins' Icon={AlternateEmailRounded}>{`name@${getTeamLoginDomain(organization.slug)}`}</DetailRow>
                <DetailRow label='Request sent' Icon={ScheduleRounded}>{formatDateMedium(organization.requestedAt)}</DetailRow>
                <DetailRow label='Approved' Icon={CheckCircleOutlined}>{formatDateMedium(organization.createdAt)}</DetailRow>
            </DetailSection>
        </DetailsDialog>
    );
}

export default CustomerDetailsDialog;
