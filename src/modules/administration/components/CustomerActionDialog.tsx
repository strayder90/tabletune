import {useState} from 'react';
import {useForm, useWatch} from 'react-hook-form';
import {MenuItem, Typography} from '@mui/material';
import EventRepeatOutlined from '@mui/icons-material/EventRepeatOutlined';
import ChevronRight from '@mui/icons-material/ChevronRight';
import EmailOutlined from '@mui/icons-material/EmailOutlined';
import ExpandMore from '@mui/icons-material/ExpandMore';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import PowerSettingsNew from '@mui/icons-material/PowerSettingsNew';
import WorkspacePremiumOutlined from '@mui/icons-material/WorkspacePremiumOutlined';

import ActionDialog from '@modules/app/components/ActionDialog';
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
import {scrollableMenuPaper} from '@utils/mui/thinScrollbar';
import {zodResolver} from '@utils/zodResolver';

const DEFAULT_EXTRA_DAYS = '14';
const titleIconSx = {color: 'primary.light', fontSize: 30};

function ActionNote({children}: {children: string}) {
    return (
        <Typography variant='body2' sx={{display: 'flex', gap: 1.5, color: 'text.secondary', overflowWrap: 'anywhere'}}>
            <InfoOutlined sx={{color: 'text.disabled', fontSize: 22}} />
            {children}
        </Typography>
    );
}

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

function ActivateDialog({customer: {organization}, onConfirm, ...dialog}: SingleActionProps) {
    const [plan, setPlan] = useState<PlanId>(organization.requestedPlan ?? organization.plan ?? BILLING_PLANS[0].id);

    return (
        <ActionDialog
            {...dialog}
            title={`Activate ${organization.name}`}
            titleIcon={<WorkspacePremiumOutlined sx={titleIconSx} />}
            confirmLabel='Activate plan'
            confirmVariant='outlined'
            confirmIcon={<ChevronRight />}
            onConfirm={() => onConfirm({kind: 'activate', plan})}
        >
            <FormField
                select
                label='Plan'
                slotProps={{
                    select: {
                        IconComponent: ExpandMore,
                        MenuProps: {
                            anchorOrigin: {vertical: 'bottom', horizontal: 'left'},
                            transformOrigin: {vertical: 'top', horizontal: 'left'},
                            slotProps: {paper: {sx: {...scrollableMenuPaper, mt: 0.5}}},
                        },
                    },
                }}
                Icon={WorkspacePremiumOutlined}
                disabled={dialog.busy}
                value={plan}
                onChange={(event) => setPlan(event.target.value as PlanId)}
            >
                {BILLING_PLANS.map(({id, name}) => <MenuItem key={id} value={id}>{`${name}, ${formatPlanPrice(id)}`}</MenuItem>)}
            </FormField>
            <ActionNote>The whole team gets full access, without an end date, until you pause it.</ActionNote>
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
                <ActionDialog
                    {...dialog}
                    title={`Turn on ${name}?`}
                    titleIcon={<PowerSettingsNew sx={titleIconSx} />}
                    confirmLabel='Turn on'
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
