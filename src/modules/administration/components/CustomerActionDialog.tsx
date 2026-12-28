import {useState} from 'react';
import {useForm, useWatch} from 'react-hook-form';
import {MenuItem} from '@mui/material';
import EventRepeatOutlined from '@mui/icons-material/EventRepeatOutlined';
import ChevronRight from '@mui/icons-material/ChevronRight';
import EmailOutlined from '@mui/icons-material/EmailOutlined';
import ExpandMore from '@mui/icons-material/ExpandMore';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import PowerSettingsNew from '@mui/icons-material/PowerSettingsNew';
import SyncRounded from '@mui/icons-material/SyncRounded';
import WorkspacePremiumOutlined from '@mui/icons-material/WorkspacePremiumOutlined';

import ActionNote from '@modules/administration/components/ActionNote';
import DeleteCustomerDialog from '@modules/administration/components/DeleteCustomerDialog';
import RecordPaymentDialog from '@modules/administration/components/RecordPaymentDialog';
import ActionDialog from '@modules/app/components/ActionDialog';
import {extendTrialSchema} from '@modules/administration/forms/extendTrialSchema';
import type {ExtendTrialFormValues} from '@modules/administration/forms/extendTrialSchema';
import type {CustomerAction, CustomerActionProps} from '@modules/administration/types';
import {formatPlanPrice, getPlan} from '@modules/administration/utils/customers';
import {formatPayment, getCurrentPeriod} from '@modules/administration/utils/payments';
import ConfirmDialog from '@modules/app/components/ConfirmDialog';
import FormField from '@modules/app/components/FormField';
import {BILLING_PLANS, PERIOD_LABELS} from '@modules/settings/constants/billingPlans';
import {getBillingPeriod} from '@modules/settings/utils/billing';
import type {BillingPeriod, Payment, PlanId} from '@/types/firestore';
import {formatDateMedium, formatDateTime} from '@/utils/date-utils';
import {extendedTrialDays, getTrialEnd} from '@/utils/organizationAccess';
import {scrollableMenuPaper} from '@utils/mui/thinScrollbar';
import {zodResolver} from '@utils/zodResolver';

const DEFAULT_EXTRA_DAYS = '14';
const titleIconSx = {color: 'primary.light', fontSize: 30};
const selectSlotProps = {
    select: {
        IconComponent: ExpandMore,
        MenuProps: {
            anchorOrigin: {vertical: 'bottom', horizontal: 'left'},
            transformOrigin: {vertical: 'top', horizontal: 'left'},
            slotProps: {paper: {sx: {...scrollableMenuPaper, mt: 0.5}}},
        },
    },
} as const;

interface CustomerActionDialogProps extends CustomerActionProps {
    action: CustomerAction;
    /** The payment that is removed. */
    payment?: Payment;
}

function ExtendDialog({customer: {organization}, onConfirm, ...dialog}: CustomerActionProps) {
    const {register, handleSubmit, control, formState: {errors}} = useForm<ExtendTrialFormValues>({
        resolver: zodResolver(extendTrialSchema), defaultValues: {days: DEFAULT_EXTRA_DAYS},
    });
    const values = extendTrialSchema.safeParse({days: useWatch({control, name: 'days'})});
    const trialDays = values.success ? extendedTrialDays(organization, Number(values.data.days)) : null;
    const newEnd = trialDays && getTrialEnd({...organization, trialDays});
    const result = newEnd ? `New end: ${formatDateMedium(newEnd)}` : trialDays && `${trialDays} days from the first login`;

    return (
        <ActionDialog
            {...dialog}
            title={`Extend the trial of ${organization.name}?`}
            titleIcon={<EventRepeatOutlined sx={titleIconSx} />}
            confirmLabel='Extend trial'
            confirmVariant='outlined'
            confirmIcon={<ChevronRight />}
            onConfirm={handleSubmit(({days}) => onConfirm({kind: 'extend', days: Number(days)}))}
        >
            <FormField
                label='Extra days'
                Icon={EventRepeatOutlined}
                required
                disabled={dialog.busy}
                {...register('days')}
                error={Boolean(errors.days)}
                helperText={errors.days?.message ?? (result && <><InfoOutlined fontSize='small' />{result}</>)}
                slotProps={{
                    htmlInput: {inputMode: 'numeric'},
                    formHelperText: {
                        'aria-live': 'polite',
                        sx: {display: 'flex', alignItems: 'center', gap: 1, mx: 0, mt: 1.5, typography: 'body2',
                            '&:not(.Mui-error)': {color: 'text.secondary'}, '& svg': {color: 'primary.light'}},
                    },
                }}
            />
        </ActionDialog>
    );
}

function ActivateDialog({customer: {organization}, onConfirm, ...dialog}: CustomerActionProps) {
    const [plan, setPlan] = useState<PlanId>(organization.requestedPlan ?? organization.plan ?? BILLING_PLANS[0].id);
    const [period, setPeriod] = useState(getBillingPeriod(organization));

    return (
        <ActionDialog
            {...dialog}
            title={`Activate ${organization.name}`}
            titleIcon={<WorkspacePremiumOutlined sx={titleIconSx} />}
            confirmLabel='Activate plan'
            confirmVariant='outlined'
            confirmIcon={<ChevronRight />}
            onConfirm={() => onConfirm({kind: 'activate', plan, period})}
        >
            <FormField
                select
                label='Plan'
                slotProps={selectSlotProps}
                Icon={WorkspacePremiumOutlined}
                disabled={dialog.busy}
                value={plan}
                onChange={(event) => setPlan(event.target.value as PlanId)}
            >
                {BILLING_PLANS.map(({id, name}) => <MenuItem key={id} value={id}>{`${name}, ${formatPlanPrice(id, period)}`}</MenuItem>)}
            </FormField>
            <FormField
                select
                label='Billing'
                slotProps={selectSlotProps}
                Icon={SyncRounded}
                disabled={dialog.busy}
                value={period}
                onChange={(event) => setPeriod(event.target.value as BillingPeriod)}
            >
                {Object.entries(PERIOD_LABELS).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
            </FormField>
            <ActionNote>The whole team gets full access, without an end date, until you pause it.</ActionNote>
        </ActionDialog>
    );
}

function CustomerActionDialog({action, payment, ...props}: CustomerActionDialogProps) {
    const {customer, onConfirm, ...dialog} = props;
    const {organization: {name, plan, requestedPlan}, owner} = customer;

    switch (action) {
        case 'extend':
            return <ExtendDialog {...props} />;
        case 'activate':
            return <ActivateDialog {...props} />;
        case 'recordPayment':
            return <RecordPaymentDialog {...props} />;
        case 'delete':
            return <DeleteCustomerDialog {...props} />;
        case 'removePayment':
            return payment && (
                <ConfirmDialog {...dialog} title='Remove this payment?' confirmLabel='Remove' onConfirm={() => onConfirm({kind: 'removePayment', payment})}>
                    {`${name}, ${formatDateTime(payment.paidAt)}: ${formatPayment(payment)}. Remove it only if you wrote it down by mistake.`}
                </ConfirmDialog>
            );
        case 'pause':
            return (
                <ConfirmDialog {...dialog} title={`Pause ${name}?`} confirmLabel='Pause' onConfirm={() => onConfirm({kind: 'pause'})}>
                    This turns the whole team off until you turn it on again. Nothing is deleted.
                </ConfirmDialog>
            );
        case 'declinePlan': {
            // The last payment tells which period their own plan goes back to.
            const isWaitingForPayments = Boolean(plan) && !customer.payments;

            return (
                <ConfirmDialog {...dialog} title={`Decline the plan of ${name}?`} confirmLabel='Decline' confirmDisabled={isWaitingForPayments}
                    onConfirm={() => onConfirm({kind: 'declinePlan', period: plan && getCurrentPeriod(customer)})}>
                    {isWaitingForPayments
                        ? 'The payments of this customer are not loaded, and declining needs them. Reload the page and try again.'
                        : `${requestedPlan ? getPlan(requestedPlan).name : 'The plan'} is not activated. The access stays as it is now, and they can choose a plan again.`}
                </ConfirmDialog>
            );
        }
        case 'resume':
            return (
                <ActionDialog
                    {...dialog}
                    title={`Turn on ${name}?`}
                    titleIcon={<PowerSettingsNew sx={titleIconSx} />}
                    confirmLabel='Turn on'
                    confirmVariant='outlined'
                    confirmIcon={<ChevronRight />}
                    onConfirm={() => onConfirm({kind: 'resume'})}
                >
                    <ActionNote>The team continues with the plan or trial it had before.</ActionNote>
                </ActionDialog>
            );
        case 'sendPasswordEmail':
            return (
                <ActionDialog
                    {...dialog}
                    title='Send the password email again?'
                    titleIcon={<EmailOutlined sx={titleIconSx} />}
                    confirmLabel='Send email'
                    confirmVariant='outlined'
                    confirmIcon={<ChevronRight />}
                    onConfirm={() => { if (owner) onConfirm({kind: 'sendPasswordEmail', email: owner.email}); }}
                >
                    <ActionNote>
                        {`${owner?.email} gets a new link to set a password. The link in an earlier email may have expired.`}
                    </ActionNote>
                </ActionDialog>
            );
    }
}

export default CustomerActionDialog;
