import {Link} from 'react-router-dom';
import {Button, Typography} from '@mui/material';
import EmailOutlined from '@mui/icons-material/EmailOutlined';

import AppBanner from '@modules/app/components/AppBanner';
import ErrorBanner from '@modules/app/components/ErrorBanner';
import FormField from '@modules/app/components/FormField';
import {useRecoveryForm} from '@modules/authorization/hooks/useRecoveryForm';
import {Form, SubmitButton} from '@modules/authorization/styles/AuthorizationPage.styles';

export default function RecoveryForm() {
    const {setup, address, submit, error, failure, sent, busy} = useRecoveryForm();

    return <Form onSubmit={submit} noValidate>
        <Typography component='h1' variant='h5' align='center'>
            {setup ? 'Get a new password link' : 'Forgot your password?'}
        </Typography>
        <Typography color='text.secondary'>Enter your account email. If you use a team login, ask your manager to reset your password.</Typography>
        {failure && <ErrorBanner error={failure}/>}
        {sent && <AppBanner role='status' severity='info'>If this email is eligible, you’ll receive a reset link. Check your spam folder too.</AppBanner>}
        <FormField label='Email Address' Icon={EmailOutlined} required type='email' autoComplete='email'
            {...address} error={!!error} helperText={error} disabled={busy}/>
        <SubmitButton type='submit' variant='contained' disabled={busy} sx={{width: '100%', minHeight: 44}}>
            {busy ? 'Sending…' : sent ? 'Resend reset link' : 'Send reset link'}
        </SubmitButton>
        <Button component={Link} to='/' replace disabled={busy} sx={{minHeight: 44, textTransform: 'none'}}>Back to login</Button>
    </Form>;
}
