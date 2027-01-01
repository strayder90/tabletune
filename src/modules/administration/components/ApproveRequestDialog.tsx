import {useMemo} from 'react';
import {useForm, useWatch} from 'react-hook-form';
import {InputAdornment} from '@mui/material';
import AlternateEmailRounded from '@mui/icons-material/AlternateEmailRounded';
import ApartmentRounded from '@mui/icons-material/ApartmentRounded';
import EmailOutlined from '@mui/icons-material/EmailOutlined';

import ActionDialog from '@modules/app/components/ActionDialog';
import {createApproveRequestSchema} from '@modules/administration/forms/approveRequestSchema';
import type {ApproveRequestFormValues} from '@modules/administration/forms/approveRequestSchema';
import AppBanner from '@modules/app/components/AppBanner';
import FormField from '@modules/app/components/FormField';
import type {RegistrationRequest} from '@/types/firestore';
import {TRIAL_DAYS} from '@/utils/organizationAccess';
import {suggestSlug, TEAM_LOGIN_ENDING} from '@/utils/teamLogin';
import {zodResolver} from '@utils/zodResolver';
import type {ShownError} from '@utils/errors/types';

interface ApproveRequestDialogProps {
    open: boolean;
    request: RegistrationRequest;
    /** Short names that other organizations have. */
    takenSlugs: readonly string[];
    busy: boolean;
    error: ShownError | null;
    onClose: () => void;
    onApprove: (values: ApproveRequestFormValues) => void;
}

/** Give it the request as `key`, so that every request starts with its own values. */
function ApproveRequestDialog({open, request, takenSlugs, busy, error, onClose, onApprove}: ApproveRequestDialogProps) {
    const resolver = useMemo(() => zodResolver(createApproveRequestSchema(takenSlugs)), [takenSlugs]);
    const {register, handleSubmit, control, formState: {errors}} = useForm<ApproveRequestFormValues>({
        resolver,
        defaultValues: {
            organizationName: request.organization.trim(),
            slug: suggestSlug(request.organization, takenSlugs),
            ownerEmail: request.email.trim(),
        },
    });
    const slug = useWatch({control, name: 'slug'});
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
            <FormField
                label='Ending of team logins'
                Icon={AlternateEmailRounded}
                {...field('slug')}
                helperText={errors.slug?.message ?? (slug ? `Team members log in like maria@${slug}${TEAM_LOGIN_ENDING}` : undefined)}
                slotProps={{input: {endAdornment: <InputAdornment position='end'>{TEAM_LOGIN_ENDING}</InputAdornment>}}}
            />
            <FormField label='Owner email' type='email' Icon={EmailOutlined} {...field('ownerEmail')} helperText={errors.ownerEmail?.message} />
            <AppBanner severity='info'>
                {request.firstName} gets an email to set a password. The {TRIAL_DAYS} free days start with the first login.
            </AppBanner>
        </ActionDialog>
    );
}

export default ApproveRequestDialog;
