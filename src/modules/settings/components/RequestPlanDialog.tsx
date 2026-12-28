import {useForm, useWatch} from 'react-hook-form';
import {Box, Stack, Typography} from '@mui/material';
import {alpha} from '@mui/material/styles';
import ApartmentRounded from '@mui/icons-material/ApartmentRounded';
import ContactMailOutlined from '@mui/icons-material/ContactMailOutlined';
import EditNoteOutlined from '@mui/icons-material/EditNoteOutlined';
import HourglassBottomRounded from '@mui/icons-material/HourglassBottomRounded';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import InsightsOutlined from '@mui/icons-material/InsightsOutlined';
import SendRounded from '@mui/icons-material/SendRounded';
import WorkspacePremiumOutlined from '@mui/icons-material/WorkspacePremiumOutlined';

import DetailRow from '@modules/app/components/DetailRow';
import DetailSection from '@modules/app/components/DetailSection';
import EntityFormActions from '@modules/app/components/EntityFormActions';
import FormDialog from '@modules/app/components/FormDialog';
import FormField from '@modules/app/components/FormField';
import GradientAvatar from '@modules/app/components/GradientAvatar';
import {getErrorMessage} from '@modules/app/utils/errorMessages';
import CountedHelperText from '@modules/settings/components/CountedHelperText';
import PlanLimitWarning from '@modules/settings/components/PlanLimitWarning';
import {MAX_SUPPORT_TEXT_LENGTH} from '@modules/settings/constants/support';
import {requestPlanSchema} from '@modules/settings/forms/requestPlanSchema';
import type {RequestPlanFormValues} from '@modules/settings/forms/requestPlanSchema';
import type {BillingPlan, PlanUsage} from '@modules/settings/types';
import {describePrice, describeSubscription, describeUsage} from '@modules/settings/utils/billing';
import {useRequestPlan} from '@/hooks/organizations.hooks';
import type {BillingPeriod, Organization} from '@/types/firestore';
import {countDays, getTrialDaysLeft} from '@/utils/organizationAccess';
import {zodResolver} from '@utils/zodResolver';

interface RequestPlanDialogProps {
    open: boolean;
    organization: Organization;
    plan: BillingPlan;
    period: BillingPeriod;
    usage: PlanUsage;
    onClose: () => void;
}

function describeNow(organization: Organization): string {
    const {plan, status} = describeSubscription(organization);
    const daysLeft = getTrialDaysLeft(organization);

    return `${plan} · ${daysLeft ? `${countDays(daysLeft)} left` : status}`;
}

/** Sends the request for a plan to TableTune. Keep it mounted while it is closed, so that a text that was not sent is still there. */
function RequestPlanDialog({open, organization, plan, period, usage, onClose}: RequestPlanDialogProps) {
    const request = useRequestPlan();
    const busy = request.isPending;
    const {register, handleSubmit, control, reset, formState: {errors}} = useForm<RequestPlanFormValues>({
        resolver: zodResolver(requestPlanSchema), defaultValues: {contact: '', message: ''},
    });
    const message = useWatch({control, name: 'message'});

    const handleClose = () => {
        if (busy) return;

        request.reset();
        onClose();
    };

    const submit = (values: RequestPlanFormValues) => request.mutate(
        {organizationId: organization.id, request: {plan: plan.id, period, contact: values.contact, message: values.message || null}},
        {
            onSuccess: () => {
                reset();
                request.reset();
                onClose();
            },
        }
    );

    return (
        <FormDialog
            open={open}
            title={`Request ${plan.name}`}
            description='We turn it on for your whole team and contact you about the payment.'
            avatar={<GradientAvatar><WorkspacePremiumOutlined /></GradientAvatar>}
            maxWidth={520}
            busy={busy}
            closeDisabled={busy}
            error={request.error && getErrorMessage(request.error)}
            onClose={handleClose}
            onSubmit={handleSubmit(submit)}
            actions={(
                <EntityFormActions
                    editing={false}
                    submitting={busy}
                    saveDisabled={busy}
                    submit={{label: 'Send request', busyLabel: 'Sending...', Icon: SendRounded}}
                    onClose={handleClose}
                />
            )}
        >
            <Stack
                direction='row'
                sx={({palette}) => ({
                    alignItems: 'center', justifyContent: 'space-between', gap: 2, px: 2, py: 1.5, borderRadius: '14px',
                    border: `1px solid ${alpha(palette.secondary.main, 0.6)}`, bgcolor: alpha(palette.secondary.main, 0.12),
                })}
            >
                <Box>
                    <Typography sx={{fontWeight: 700}}>{plan.name}</Typography>
                    <Typography variant='body2' color='text.secondary'>Nothing is charged now</Typography>
                </Box>
                <Typography sx={{fontWeight: 700, whiteSpace: 'nowrap'}}>{describePrice(plan, period)}</Typography>
            </Stack>
            <PlanLimitWarning plan={plan} usage={usage} />
            <FormField
                label='Where should we send the payment details?'
                Icon={ContactMailOutlined}
                required
                type='email'
                placeholder='name@gmail.com'
                disabled={busy}
                {...register('contact')}
                error={Boolean(errors.contact)}
                helperText={errors.contact?.message ?? 'We answer by email. Use an address that you check.'}
            />
            <FormField
                label='Anything we should know?'
                Icon={EditNoteOutlined}
                multiline
                placeholder='For example: We open a second venue in March. Can we start then?'
                minRows={3}
                maxRows={8}
                disabled={busy}
                {...register('message')}
                error={Boolean(errors.message)}
                helperText={(
                    <CountedHelperText length={message.length} maximum={MAX_SUPPORT_TEXT_LENGTH}>{errors.message?.message ?? 'Optional'}</CountedHelperText>
                )}
                slotProps={{htmlInput: {maxLength: MAX_SUPPORT_TEXT_LENGTH}}}
            />
            <DetailSection divided title='Sent with your request' Icon={InfoOutlined}>
                <DetailRow label='Organization' Icon={ApartmentRounded}>{organization.name}</DetailRow>
                <DetailRow label='Now' Icon={HourglassBottomRounded}>{describeNow(organization)}</DetailRow>
                <DetailRow label='You use' Icon={InsightsOutlined}>{describeUsage(usage)}</DetailRow>
            </DetailSection>
        </FormDialog>
    );
}

export default RequestPlanDialog;
