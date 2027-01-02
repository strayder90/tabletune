import {useEffect, useRef, useState} from 'react';
import {Navigate, Link as RouterLink} from 'react-router-dom';
import {Box, Button, Divider, IconButton, Link, Stack, Typography} from '@mui/material';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import CheckCircleOutlineRounded from '@mui/icons-material/CheckCircleOutlineRounded';
import KeyRounded from '@mui/icons-material/KeyRounded';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';

import AppLogo from '@modules/app/components/AppLogo';
import CurvedBackdrop from '@modules/app/components/CurvedBackdrop';
import {HomeScreenIllustration} from '@modules/authorization/components/WelcomeIllustrations';
import {WelcomeCard, WelcomePanel, WelcomeRoot} from '@modules/authorization/styles/Welcome.styles';
import {supportMailto} from '@modules/settings/constants/support';
import {installationDevice} from '@utils/device';
import InstallAppDialog from '@modules/app/components/installation/InstallAppDialog';
import {isInstalled} from '@utils/installation';

/** Public installation help for owners and staff, before they sign in. */
export default function WelcomePage() {
    const [step, setStep] = useState(() => new URLSearchParams(window.location.search).get('install') === '1' ? 1 : 0);
    const title = useRef<HTMLHeadingElement>(null);
    const device = installationDevice(navigator);
    const heading = step === 0 ? 'Welcome to Table Tune' : step === 2 ? 'You are ready'
        : device.ios ? 'Add it to your phone' : 'Install Table Tune';

    useEffect(() => { title.current?.focus({preventScroll: true}); }, [step]);


    if (isInstalled()) return <Navigate to='/' replace/>;

    return (
        <WelcomeRoot>
            <CurvedBackdrop/>
            {/* The guide takes the place of the card, which would stick out behind it. */}
            <WelcomeCard elevation={0} sx={{visibility: step === 1 ? 'hidden' : 'visible'}}>
                <Box sx={{position: 'relative', display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 44}}>
                    {step > 0 && <IconButton aria-label='Back' onClick={() => setStep(step - 1)}
                        sx={{position: 'absolute', left: -1, minWidth: 44, minHeight: 44}}><ArrowBackRounded/></IconButton>}
                    <Typography variant='body2' color='text.secondary'>Step {step + 1} of 3</Typography>
                </Box>
                <Box role='progressbar' aria-label='Welcome progress' aria-valuemin={1} aria-valuemax={3} aria-valuenow={step + 1}
                    sx={{display: 'flex', gap: .75}}>
                    {[0, 1, 2].map(segment => <Box key={segment} sx={{flex: 1, height: 4, borderRadius: 2,
                        bgcolor: segment <= step ? 'primary.main' : 'action.selected'}}/>)}
                </Box>
                <Stack spacing={1.5} sx={{alignItems: 'center', textAlign: 'center', mt: {xs: 'auto', sm: 0}}}>
                    {step === 0 && <AppLogo alt='TableTune' sx={{width: {xs: 124, sm: 104}, aspectRatio: '1'}}/>}
                    {step === 2 && <CheckCircleOutlineRounded color='success' sx={{fontSize: 30, mt: 1}}/>}
                    <Typography component='h1' variant='h6' ref={title} tabIndex={-1}
                        sx={{outline: 'none', overflowWrap: 'anywhere', fontWeight: 700}}>{heading}</Typography>
                    <Typography variant='body2' color='text.secondary' sx={{lineHeight: 1.65}}>
                        {step === 0 ? <>Your account is ready. Let&apos;s put the app on your {device.mobile ? 'phone' : 'computer'}. It takes about a minute.</>
                            : step === 1 ? device.ios ? 'Follow the steps in Safari.' : 'You don’t need an app store.'
                                : <>Open Table Tune from your {device.mobile ? 'Home Screen' : 'desktop'}.</>}
                    </Typography>
                </Stack>
                {step === 1 && <InstallAppDialog open showLogin hideBackdrop onClose={() => setStep(0)} onComplete={() => setStep(2)}/>}
                {step === 2 && <>
                    <HomeScreenIllustration/>
                    <WelcomePanel sx={{alignItems: 'flex-start'}}>
                        <KeyRounded color='primary' sx={{fontSize: 20, mt: .25}}/>
                        <Typography variant='body2'>Log in there with your email and new password.</Typography>
                    </WelcomePanel>
                    <Divider sx={{my: 'auto', color: 'text.secondary', typography: 'caption', fontWeight: 600}}>OR</Divider>
                </>}
                <Stack spacing={.5} sx={step === 2 ? undefined : {mt: 'auto', pt: 2}}>
                    {step === 0 && <Button variant='outlined' endIcon={<ArrowForwardRounded/>} onClick={() => setStep(1)}>Get started</Button>}
                    {step === 2 && <Button component={RouterLink} to='/' variant='outlined'>Log in here instead</Button>}
                    {step < 2 && <Button component={RouterLink} to='/' variant={step === 0 ? 'outlined' : 'text'}
                        sx={step === 1 ? {textDecoration: 'underline', color: 'text.secondary'} : undefined}>Skip and log in here</Button>}
                    <Link href={supportMailto('Help installing Table Tune')}
                        sx={{py: 1.5, textAlign: 'center', minHeight: 44, color: 'text.secondary', fontSize: 13}}>
                        Need help? Contact support
                    </Link>
                </Stack>
            </WelcomeCard>
        </WelcomeRoot>
    );
}
