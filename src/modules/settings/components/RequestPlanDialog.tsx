import {Typography} from '@mui/material';

import ActionDialog from '@modules/app/components/ActionDialog';
import {getErrorMessage} from '@modules/app/utils/errorMessages';
import PlanLimitWarning from '@modules/settings/components/PlanLimitWarning';
import type {BillingPlan, PlanUsage} from '@modules/settings/types';
import {useRequestPlan} from '@/hooks/organizations.hooks';

interface RequestPlanDialogProps {
    open: boolean;
    organizationId: string;
    plan: BillingPlan;
    usage: PlanUsage;
    onClose: () => void;
}

/** Asks once more before the request for a plan reaches TableTune. */
function RequestPlanDialog({open, organizationId, plan, usage, onClose}: RequestPlanDialogProps) {
    const {mutate, isPending, error, reset} = useRequestPlan();

    function close() {
        reset();
        onClose();
    }

    return (
        <ActionDialog
            open={open}
            title={`Request ${plan.name}?`}
            confirmLabel='Send request'
            busy={isPending}
            error={error ? getErrorMessage(error) : null}
            onClose={close}
            onConfirm={() => mutate({organizationId, plan: plan.id}, {onSuccess: close})}
        >
            <Typography sx={{fontWeight: 700}}>{plan.name} · €{plan.monthlyPrice} per month</Typography>
            <Typography variant='body2' color='text.secondary'>
                We turn the plan on for your whole team and contact you about the payment. Nothing is charged now.
            </Typography>
            <PlanLimitWarning plan={plan} usage={usage} />
        </ActionDialog>
    );
}

export default RequestPlanDialog;
