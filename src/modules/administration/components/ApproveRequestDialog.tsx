import {useForm} from 'react-hook-form';
import ApartmentRounded from '@mui/icons-material/ApartmentRounded';
import EmailOutlined from '@mui/icons-material/EmailOutlined';

import ActionDialog from '@modules/app/components/ActionDialog';
import {approveRequestSchema} from '@modules/administration/forms/approveRequestSchema';
import type {ApproveRequestFormValues} from '@modules/administration/forms/approveRequestSchema';
import AppBanner from '@modules/app/components/AppBanner';
import FormField from '@modules/app/components/FormField';
import type {RegistrationRequest} from '@/types/firestore';
import {TRIAL_DAYS} from '@/utils/organizationAccess';
import {zodResolver} from '@utils/zodResolver';
import type {ShownError} from '@utils/errors/types';

interface ApproveRequestDialogProps {
    open: boolean;
    request: RegistrationRequest;
    busy: boolean;
    error: ShownError | null;
    onClose: () => void;
    onApprove: (values: ApproveRequestFormValues) => void;
}

/** Give it the request as `key`, so that every request starts with its own values. */
function ApproveRequestDialog({open, request, busy, error, onClose, onApprove}: ApproveRequestDialogProps) {
    const {register, handleSubmit, formState: {errors}} = useForm<ApproveRequestFormValues>({
        resolver: zodResolver(approveRequestSchema),
        defaultValues: {
            organizationName: request.organization.trim(),
            ownerEmail: request.email.trim(),
        },
    });
    const field = (name: keyof ApproveRequestFormValues) => ({...register(name), required: true, disabled: busy, error: Boolean(errors[name])});

    return (
        <ActionDialog
            open={open}
            title={`Approve ${request.organization}?`}
            confirmLabel={busy ? 'Approving...' : 'Approve'}
            busy={busy}
            error={error}
            onClose={onClose}
            onConfirm={handleSubmit(onApprove)}
        >
            <FormField label='Organization name' Icon={ApartmentRounded} {...field('organizationName')} helperText={errors.organizationName?.message} />
            <FormField label='Owner email' type='email' Icon={EmailOutlined} {...field('ownerEmail')} helperText={errors.ownerEmail?.message} />
            <AppBanner severity='info'>
                {request.firstName} gets an email to set a password. The {TRIAL_DAYS} free days start with the first login.
            </AppBanner>
        </ActionDialog>
    );
}

export default ApproveRequestDialog;
