import {useForm} from 'react-hook-form';
import {Stack, Typography} from '@mui/material';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import RadioButtonUncheckedRounded from '@mui/icons-material/RadioButtonUncheckedRounded';

import PasswordField from '@modules/app/components/PasswordField';
import AppBanner from '@modules/app/components/AppBanner';
import {Form} from '@modules/authorization/styles/AuthorizationPage.styles';
import {ActionButton} from '@modules/authorization/styles/AuthAction.styles';
import {actionPassword, passwordChecks} from '@modules/authorization/forms/actionPassword';
import {zodResolver} from '@utils/zodResolver';

interface Props {
    setup: boolean;
    rejected: boolean;
    save: (password: string) => Promise<void>;
}

export default function ActionPasswordForm({setup, rejected, save}: Props) {
    const {register, watch, handleSubmit, formState: {isSubmitting}} = useForm({
        defaultValues: {password: '', confirm: ''}, resolver: zodResolver(actionPassword),
    });
    const [password, confirm] = watch(['password', 'confirm']);
    const checks = passwordChecks(password, confirm);

    return <Form noValidate onSubmit={handleSubmit(values => save(values.password))}>
        <PasswordField label='New password' toggleName='new password' autoComplete='new-password'
            required {...register('password')} disabled={isSubmitting}/>
        <PasswordField label='Confirm password' toggleName='confirmation' autoComplete='new-password'
            required {...register('confirm')} disabled={isSubmitting}/>
        <Stack spacing={.4} aria-live='polite'>
            <Typography variant='body2' sx={{fontWeight: 600, pb: .5}}>Password requirements</Typography>
            {checks.map(({label, met}) => {
                const Icon = met ? CheckCircleRounded : RadioButtonUncheckedRounded;

                return <Stack key={label} direction='row' spacing={1} sx={{alignItems: 'center'}}>
                    <Icon titleAccess={met ? 'Met' : 'Required'} color={met ? 'success' : 'disabled'} sx={{fontSize: 17}}/>
                    <Typography variant='body2' color={met ? 'text.primary' : 'text.secondary'}>{label}</Typography>
                </Stack>;
            })}
        </Stack>
        {rejected && <AppBanner severity='error'>This password doesn’t meet the account policy. Try a stronger password.</AppBanner>}
        <ActionButton type='submit' variant='contained' disabled={isSubmitting || !checks.every(check => check.met)}
            endIcon={<ArrowForwardRounded/>}>
            {isSubmitting ? 'Saving…' : setup ? 'Create password' : 'Reset password'}
        </ActionButton>
    </Form>;
}
