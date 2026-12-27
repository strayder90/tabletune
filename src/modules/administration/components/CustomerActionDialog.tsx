import {useState} from 'react';
import {useForm, useWatch} from 'react-hook-form';
import {MenuItem, Typography} from '@mui/material';
import EventRepeatOutlined from '@mui/icons-material/EventRepeatOutlined';
import WorkspacePremiumOutlined from '@mui/icons-material/WorkspacePremiumOutlined';

import ActionDialog from '@modules/administration/components/ActionDialog';
import {extendTrialSchema} from '@modules/administration/forms/extendTrialSchema';
import type {ExtendTrialFormValues} from '@modules/administration/forms/extendTrialSchema';
import type {Customer, CustomerAction} from '@modules/administration/types';
import {formatPlanPrice, getPlan} from '@modules/administration/utils/customers';
import ConfirmDialog from '@modules/app/components/ConfirmDialog';
import FormField from '@modules/app/components/FormField';
import {BILLING_PLANS} from '@modules/settings/constants/billingPlans';
import type {CustomerChange} from '@/hooks/administration.hooks';
import type {PlanId} from '@/types/firestore';
import {formatDateMedium} from '@/utils/date-utils';
import {extendedTrialDays, getTrialEnd} from '@/utils/organizationAccess';
import {zodResolver} from '@utils/zodResolver';

const DEFAULT_EXTRA_DAYS = '14';

interface CustomerActionDialogProps {
    open: boolean;
    customer: Customer;
    action: CustomerAction;
    busy: boolean;
    error: string | null;
    onClose: () => void;
    onConfirm: (change: CustomerChange) => void;
}

type SingleActionProps = Omit<CustomerActionDialogProps, 'action'>;

function ExtendDialog({customer: {organization}, onConfirm, ...dialog}: SingleActionProps) {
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
            confirmLabel='Extend trial'
            onConfirm={handleSubmit(({days}) => onConfirm({kind: 'extend', days: Number(days)}))}
        >
            <FormField
                label='Extra days'
                Icon={EventRepeatOutlined}
                required
                disabled={dialog.busy}
                {...register('days')}
                error={Boolean(errors.days)}
                helperText={errors.days?.message ?? result}
                slotProps={{htmlInput: {inputMode: 'numeric'}}}
            />
        </ActionDialog>
    );
}

function ActivateDialog({customer: {organization}, onConfirm, ...dialog}: SingleActionProps) {
    const [plan, setPlan] = useState<PlanId>(organization.requestedPlan ?? organization.plan ?? BILLING_PLANS[0].id);

    return (
        <ActionDialog
            {...dialog}
            title={`Activate ${organization.name}?`}
            confirmLabel='Activate plan'
            onConfirm={() => onConfirm({kind: 'activate', plan})}
        >
            <FormField
                select
                label='Plan'
                Icon={WorkspacePremiumOutlined}
                disabled={dialog.busy}
                value={plan}
                onChange={(event) => setPlan(event.target.value as PlanId)}
            >
                {BILLING_PLANS.map(({id, name}) => <MenuItem key={id} value={id}>{`${name}, ${formatPlanPrice(id)}`}</MenuItem>)}
            </FormField>
            <Typography variant='body2' sx={{color: 'text.secondary'}}>
                The whole team gets full access, without an end date, until you pause it.
            </Typography>
        </ActionDialog>
    );
}

function CustomerActionDialog({action, ...props}: CustomerActionDialogProps) {
    const {customer: {organization: {name, requestedPlan}, owner}, onConfirm, ...dialog} = props;

    switch (action) {
        case 'extend':
            return <ExtendDialog {...props} />;
        case 'activate':
            return <ActivateDialog {...props} />;
        case 'pause':
            return (
                <ConfirmDialog {...dialog} title={`Pause ${name}?`} confirmLabel='Pause' onConfirm={() => onConfirm({kind: 'pause'})}>
                    This turns the whole team off until you turn it on again. Nothing is deleted.
                </ConfirmDialog>
            );
        case 'declinePlan':
            return (
                <ConfirmDialog {...dialog} title={`Decline the plan of ${name}?`} confirmLabel='Decline' onConfirm={() => onConfirm({kind: 'declinePlan'})}>
                    {`${requestedPlan ? getPlan(requestedPlan).name : 'The plan'} is not activated. The access stays as it is now, and they can choose a plan again.`}
                </ConfirmDialog>
            );
        case 'resume':
            return (
                <ActionDialog {...dialog} title={`Turn on ${name}?`} confirmLabel='Turn on' onConfirm={() => onConfirm({kind: 'resume'})}>
                    <Typography variant='body2' sx={{color: 'text.secondary'}}>The team continues with the plan or trial it had before.</Typography>
                </ActionDialog>
            );
        case 'sendPasswordEmail':
            return (
                <ActionDialog
                    {...dialog}
                    title='Send the password email again?'
                    confirmLabel='Send email'
                    onConfirm={() => { if (owner) onConfirm({kind: 'sendPasswordEmail', email: owner.email}); }}
                >
                    <Typography variant='body2' sx={{color: 'text.secondary'}}>
                        {`${owner?.email} gets a new link to set a password. The link in an earlier email may have expired.`}
                    </Typography>
                </ActionDialog>
            );
    }
}

export default CustomerActionDialog;
