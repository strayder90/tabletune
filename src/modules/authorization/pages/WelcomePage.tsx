import {useEffect, useRef, useState} from 'react';
import {Navigate, Link as RouterLink} from 'react-router-dom';
import {Box, Button, IconButton, Link, Stack, Typography} from '@mui/material';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import InstallMobileRounded from '@mui/icons-material/InstallMobileRounded';
import CheckCircleOutlineRounded from '@mui/icons-material/CheckCircleOutlineRounded';
import CelebrationOutlined from '@mui/icons-material/CelebrationOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import KeyRounded from '@mui/icons-material/KeyRounded';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';

import AppBanner from '@modules/app/components/AppBanner';
import CopyTextButton from '@modules/app/components/CopyTextButton';
import {HomeScreenIllustration, InstallAppIllustration, IPhoneInstallSteps, SafariShareIllustration} from '@modules/authorization/components/WelcomeIllustrations';
import {WelcomeCard, WelcomePanel, WelcomeRoot} from '@modules/authorization/styles/Welcome.styles';
import {supportMailto} from '@modules/settings/constants/support';
import {installationDevice} from '@utils/device';
import {isInstalled, useInstallationPrompt} from '@utils/installation';

/** Public installation help for owners and staff, before they sign in. */
export default function WelcomePage() {
    const [step, setStep] = useState(0);
    const [busy, setBusy] = useState(false);
    const [fallback, setFallback] = useState(false);
    const title = useRef<HTMLHeadingElement>(null);
    const prompt = useInstallationPrompt();
    const device = installationDevice(navigator);
    const heading = step === 0 ? 'Welcome to Table Tune' : step === 2 ? 'You are ready'
        : device.ios ? 'Add it to your phone' : 'Install Table Tune';

    useEffect(() => { title.current?.focus({preventScroll: true}); }, [step]);

    if (isInstalled()) return <Navigate to='/' replace/>;

    async function install() {
        if (!prompt || busy) return;

        setBusy(true);

        try {
            if (await prompt() === 'accepted') setStep(2);
            else setFallback(true);
        } catch {
            setFallback(true);
        } finally {
            setBusy(false);
        }
    }

    return (
<WelcomeRoot>
            <WelcomeCard elevation={0}>
                <Box sx={{position: 'relative', display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 44}}>
                    {step > 0 && <IconButton aria-label='Back' disabled={busy} onClick={() => setStep(step - 1)}
                        sx={{position: 'absolute', left: -1, minWidth: 44, minHeight: 44}}><ArrowBackRounded/></IconButton>}
                    <Typography variant='body2' color='text.secondary'>Step {step + 1} of 3</Typography>
                </Box>
                <Box role='progressbar' aria-label='Welcome progress' aria-valuemin={1} aria-valuemax={3} aria-valuenow={step + 1}
                    sx={{display: 'flex', gap: .75}}>
                    {[0, 1, 2].map(segment => <Box key={segment} sx={{flex: 1, height: 4, borderRadius: 2,
                        bgcolor: segment <= step ? 'primary.main' : 'action.selected'}}/>)}
                </Box>
                <Stack spacing={1.5} sx={{alignItems: 'center', textAlign: 'center'}}>
                    {step === 0 && <CelebrationOutlined color='primary' sx={{fontSize: 30, mt: 1}}/>}
                    {step === 2 && <CheckCircleOutlineRounded color='success' sx={{fontSize: 30, mt: 1}}/>}
                    <Typography component='h1' variant='h6' ref={title} tabIndex={-1}
                        sx={{outline: 'none', overflowWrap: 'anywhere', fontWeight: 700}}>{heading}</Typography>
                    <Typography variant='body2' color='text.secondary' sx={{lineHeight: 1.65}}>
                        {step === 0 ? <>Your account is ready. Let&apos;s put the app on your {device.mobile ? 'phone' : 'computer'}. It takes about a minute.</>
                            : step === 1 ? device.ios ? 'It takes three taps in Safari.' : 'You don’t need an app store.'
                                : <>Open Table Tune from your {device.mobile ? 'Home Screen' : 'desktop'}.</>}
                    </Typography>
                </Stack>
                {step === 1 && <Stack spacing={1.5}>
                    {device.embedded && <AppBanner severity='info'>
                        <Stack spacing={1.5}>
                            <Typography variant='body2'>Open this page in {device.browser} to install Table Tune. You can also follow the steps below.</Typography>
                            <CopyTextButton value={window.location.href} label='Copy page link'/>
                        </Stack>
                    </AppBanner>}
                    {device.ios ? <>
                        <SafariShareIllustration/>
                        <IPhoneInstallSteps/>
                    </> : <>
                        <InstallAppIllustration/>
                        <WelcomePanel sx={{alignItems: 'flex-start'}}>
                            <InfoOutlined color='primary' sx={{fontSize: 20, mt: .25}}/>
                            <Typography variant='body2'>
                                {prompt && !fallback ? 'Your browser asks once. Confirm with “Install”.' : <>
                                    {fallback ? 'Installation was not completed. ' : ''}
                                    Open your browser menu and look for Install app or Add to Home Screen.
                                    If your browser does not offer installation, you can log in here.
                                </>}
                            </Typography>
                        </WelcomePanel>
                    </>}
                </Stack>}
                {step === 2 && <>
                    <HomeScreenIllustration/>
                    <WelcomePanel sx={{alignItems: 'flex-start'}}>
                        <KeyRounded color='primary' sx={{fontSize: 20, mt: .25}}/>
                        <Typography variant='body2'>Log in there with your email and new password.</Typography>
                    </WelcomePanel>
                </>}
                <Stack spacing={.5} sx={{mt: 'auto', pt: 2}}>
                    {step === 0 && <Button variant='outlined' endIcon={<ArrowForwardRounded/>} onClick={() => setStep(1)}>Get started</Button>}
                    {step === 1 && <>
                        {prompt && !device.ios && <Button variant='contained' startIcon={<InstallMobileRounded/>} disabled={busy}
                            onClick={() => void install()}>Install Table Tune</Button>}
                        {(device.ios || !prompt) && <Button variant={device.ios ? 'contained' : 'outlined'}
                            disabled={busy} onClick={() => setStep(2)}>I have added it</Button>}
                    </>}
                    {step === 2 && <Button component={RouterLink} to='/' variant='outlined'>Log in here instead</Button>}
                    {step < 2 && <Button component={RouterLink} to='/' variant={step === 0 ? 'outlined' : 'text'} disabled={busy}
                        sx={step === 1 ? {textDecoration: 'underline', color: 'text.secondary'} : undefined}>Skip and log in here</Button>}
                    <Link href={supportMailto('Help installing Table Tune')}
                        sx={{py: 1.5, textAlign: 'center', minHeight: 44, color: 'text.secondary', fontSize: 13}}>
                        Need help? Write to us
                    </Link>
                </Stack>
            </WelcomeCard>
        </WelcomeRoot>
    );
}
