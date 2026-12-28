import {Button, Typography, useTheme} from '@mui/material';
import ContactMailOutlined from '@mui/icons-material/ContactMailOutlined';
import EditNoteOutlined from '@mui/icons-material/EditNoteOutlined';
import EuroRounded from '@mui/icons-material/EuroRounded';
import HourglassBottomRounded from '@mui/icons-material/HourglassBottomRounded';
import InsightsOutlined from '@mui/icons-material/InsightsOutlined';
import PersonOutlined from '@mui/icons-material/PersonOutlined';
import PowerSettingsNew from '@mui/icons-material/PowerSettingsNew';
import ReplyRounded from '@mui/icons-material/ReplyRounded';
import WorkspacePremiumOutlined from '@mui/icons-material/WorkspacePremiumOutlined';

import type {AskForAction, Customer} from '@modules/administration/types';
import {formatPlanPrice, getPlan} from '@modules/administration/utils/customers';
import {formatSent} from '@modules/administration/utils/formatSent';
import {getAnswerLink} from '@modules/administration/utils/supportMessages';
import DetailRow from '@modules/app/components/DetailRow';
import DetailSection from '@modules/app/components/DetailSection';
import DetailsDialog from '@modules/app/components/DetailsDialog';
import GradientAvatar from '@modules/app/components/GradientAvatar';
import StatusPill from '@modules/app/components/StatusPill';
import {describeUsage} from '@modules/settings/utils/billing';
import {useOrganizationUsage} from '@/hooks/administration.hooks';
import {formButtonSx, wordsOnlyWhenTightSx} from '@utils/mui/formButtonSx';

interface PlanRequestDetailsProps {
    open: boolean;
    customer: Customer;
    onClose: () => void;
    onAction: AskForAction;
}

const buttonSx = {...formButtonSx, ...wordsOnlyWhenTightSx, px: 1.5};

/** What a customer asks for, what they use now, and how to reach them. */
function PlanRequestDetails({open, customer, onClose, onAction}: PlanRequestDetailsProps) {
    const {palette} = useTheme();
    const {organization, owner, ownerName, accessLabel} = customer;
    const {name, requestedPlan, billingPeriod, planRequestedAt, planContact, planMessage} = organization;
    const {data: usage} = useOrganizationUsage(organization.id);
    const contact = planContact || owner?.email;

    return (
        <DetailsDialog
            open={open}
            title={name}
            detail={formatSent(planRequestedAt)}
            avatar={<GradientAvatar>{name.slice(0, 2).toUpperCase()}</GradientAvatar>}
            onClose={onClose}
            actions={(
                <>
                    <Button variant='outlined' color='error' onClick={() => onAction(customer, 'declinePlan')} sx={{...buttonSx, mr: 'auto'}}>Decline</Button>
                    {contact && (
                        <Button variant='outlined' startIcon={<ReplyRounded />} href={getAnswerLink(contact, 'Your TableTune plan')}
                            sx={{...buttonSx, color: 'text.primary', borderColor: 'borderLight'}}>
                            Answer
                        </Button>
                    )}
                    <Button variant='outlined' startIcon={<PowerSettingsNew />} onClick={() => onAction(customer, 'activate')} sx={buttonSx}>Activate</Button>
                </>
            )}
        >
            <DetailSection divided title='Requested plan' Icon={WorkspacePremiumOutlined}>
                {requestedPlan && (
                    <DetailRow label='Plan' Icon={WorkspacePremiumOutlined}>
                        <StatusPill label={getPlan(requestedPlan).name} color={palette.beige.main} Icon={WorkspacePremiumOutlined} />
                    </DetailRow>
                )}
                {requestedPlan && <DetailRow label='Price' Icon={EuroRounded}>{formatPlanPrice(requestedPlan, billingPeriod)}</DetailRow>}
                <DetailRow label='Access now' Icon={HourglassBottomRounded}>{accessLabel}</DetailRow>
                <DetailRow label='They use' Icon={InsightsOutlined}>{usage ? describeUsage(usage) : '—'}</DetailRow>
            </DetailSection>
            {planMessage && (
                <DetailSection title='Message' Icon={EditNoteOutlined}>
                    <Typography variant='body2' sx={{py: 0.5, lineHeight: 1.6, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'}}>{planMessage}</Typography>
                </DetailSection>
            )}
            <DetailSection divided title='Owner' Icon={PersonOutlined}>
                <DetailRow label='Name' Icon={PersonOutlined}>{ownerName}</DetailRow>
                <DetailRow label='Reach at' Icon={ContactMailOutlined}>{contact ?? '—'}</DetailRow>
            </DetailSection>
        </DetailsDialog>
    );
}

export default PlanRequestDetails;
