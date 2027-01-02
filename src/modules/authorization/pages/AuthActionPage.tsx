import {useEffect, useRef, useState} from 'react';
import {Button, Link, Stack, SvgIcon, Typography} from '@mui/material';
import {useTheme} from '@mui/material/styles';
import EmailOutlined from '@mui/icons-material/EmailOutlined';

import {takeEmailAction} from '@/emailActionEntry';
import {actionFailure, inspectEmailAction, isSetupLink, type EmailAction} from '@/services/emailAction';
import CurvedBackdrop from '@modules/app/components/CurvedBackdrop';
import FormField from '@modules/app/components/FormField';
import ActionPasswordForm from '@modules/authorization/components/ActionPasswordForm';
import ActionSuccess from '@modules/authorization/components/ActionSuccess';
import {ActionButton, ActionCard, ActionRoot} from '@modules/authorization/styles/AuthAction.styles';
import {supportMailto} from '@modules/settings/constants/support';

type State = {step: 'loading' | 'offline'}
    | {step: 'invalid' | 'uncertain'; setup: boolean}
    | {step: 'ready'; action: EmailAction}
    | {step: 'done'; title: string; setup: boolean};

export default function AuthActionPage() {
    const {palette} = useTheme();
    const [state, setState] = useState<State>({step: 'loading'});
    const [rejected, setRejected] = useState(false);
    const [busy, setBusy] = useState(false);
    const saving = useRef(false);
    const query = useRef<string | null>(null);

    useEffect(() => {
        if (state.step !== 'loading') return;
        let active = true;

        // StrictMode can restart this effect. Consume the URL only once and never write on visit.
        query.current ??= takeEmailAction();
        const value = query.current;
        const setup = isSetupLink(value);

        void Promise.resolve().then(async () => {
            if (!active) return;

            try {
                const action = await inspectEmailAction(value);

                if (active) {
                    query.current = null;
                    setState(action ? {step: 'ready', action} : {step: 'invalid', setup});
                }
            } catch (error) {
                if (!active) return;
                const invalid = actionFailure(error) === 'invalid';

                if (invalid) query.current = null;
                setState(invalid ? {step: 'invalid', setup} : {step: 'offline'});
            }
        });

        return () => { active = false; };
    }, [state.step]);

    async function save(password: string) {
        if (saving.current || state.step !== 'ready') return;
        saving.current = true;
        setBusy(true);
        setRejected(false);

        try {
            await state.action.submit(password);
            setState({step: 'done', title: state.action.success, setup: state.action.setup});
        } catch (error) {
            const failure = actionFailure(error);

            if (failure === 'weak') setRejected(true);
            else setState({step: failure === 'invalid' ? 'invalid' : 'uncertain', setup: state.action.setup});
        } finally {
            saving.current = false;
            setBusy(false);
        }
    }

    // Its windows need nothing behind them but the background.
    if (state.step === 'done') {
        return <ActionRoot>
            <CurvedBackdrop/>
            <ActionSuccess title={state.title} setup={state.setup}/>
        </ActionRoot>;
    }

    return <ActionRoot>
        <CurvedBackdrop/>
        <Stack direction='row' sx={{alignItems: 'center', mb: 2}}>
            <img src={palette.mode === 'dark' ? '/tabletune-logo.svg' : '/tabletune-logo-light.svg'} width={64} height={64} alt=''/>
            <Typography variant='h5' sx={{fontWeight: 700}}>TableTune</Typography>
        </Stack>
        <ActionCard>
            <SvgIcon color='primary' sx={{fontSize: 52}}>
                <path d='M12 2 3.5 5.5V11c0 5 3.5 9 8.5 11 5-2 8.5-6 8.5-11V5.5Z'
                    fill='currentColor' fillOpacity='.16' stroke='currentColor' strokeWidth='1.5' strokeLinejoin='round'/>
                <circle cx='12' cy='10' r='2.3'/>
                <path d='M11 11h2l.5 5h-3Z'/>
            </SvgIcon>
            {state.step === 'loading' && <Typography role='status'>Checking your link…</Typography>}
            {state.step === 'ready' && <>
                <Typography component='h1' variant='h5' align='center' sx={{fontWeight: 700}}>{state.action.title}</Typography>
                {state.action.password && <Typography color='text.secondary' align='center' variant='body2'>
                    Choose a secure password for your TableTune account.
                </Typography>}
                <Stack sx={{width: '100%'}}>
                    <FormField label='Email address' Icon={EmailOutlined} value={state.action.email}
                        autoComplete='off' slotProps={{input: {readOnly: true}}}/>
                </Stack>
                {state.action.password ? <ActionPasswordForm setup={state.action.setup} rejected={rejected} save={save}/> :
                    <ActionButton variant='contained' disabled={busy} onClick={() => void save('')}>{state.action.title}</ActionButton>}
            </>}
            {state.step === 'offline' && <>
                <Typography role='alert'>We couldn’t check your link. Check your connection and try again.</Typography>
                <Button onClick={() => setState({step: 'loading'})}>Try again</Button>
            </>}
            {(state.step === 'invalid' || state.step === 'uncertain') && <>
                <Typography role='alert' align='center'>{state.step === 'invalid'
                    ? 'This link is invalid, expired or already used. Open the latest email or request a new link.'
                    : 'We couldn’t confirm the change. Try signing in before requesting another link.'}</Typography>
                <Button href={state.setup ? '/?forgot=1&flow=onboarding' : '/?forgot=1'} variant='contained'
                    sx={{backgroundImage: 'linear-gradient(105deg, #345fe0, #713bdd)', color: 'common.white'}}>
                    Request a new password link
                </Button>
                <Link href='/'>Continue to login</Link>
            </>}
            <Typography variant='body2' color='text.secondary'>Need help?{' '}
                <Link href={supportMailto('Help with my TableTune account')}>Contact support</Link>
            </Typography>
        </ActionCard>
    </ActionRoot>;
}
