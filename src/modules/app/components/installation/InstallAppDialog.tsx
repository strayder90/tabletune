import {useEffect, useId, useState} from 'react';
import {Box, Button, Dialog, DialogContent, IconButton, Link, Stack, Tab, Tabs, Typography} from '@mui/material';
import CloseRounded from '@mui/icons-material/CloseRounded';

import AppBanner from '@modules/app/components/AppBanner';
import CopyTextButton from '@modules/app/components/CopyTextButton';
import CurvedBackdrop from '@modules/app/components/CurvedBackdrop';
import {curvedBackgroundSx} from '@modules/app/constants/curvedBackgroundSx';
import {useBrowserInstallation} from '@modules/app/hooks/useBrowserInstallation';
import InstallTutorial, {InstallIcon, type Platform} from '@modules/app/components/installation/InstallTutorial';
import {rememberGuide} from '@utils/installReminder';
import {installationDevice} from '@utils/device';
import {isInstalled} from '@utils/installation';

const platforms = {ios: 'iPhone & iPad', android: 'Android', desktop: 'Desktop'} as const;
const qrAssets = new Map([
    ['https://tabletuneio.web.app', 'production'],
    ['https://tabletuneio-staging.web.app', 'staging'],
    ['http://localhost:5174', 'local'],
    ['http://localhost:5180', 'test'],
    ['http://localhost:5173', 'dev'],
]);

function PhoneLink({url}: {url: string}) {
    const asset = qrAssets.get(window.location.origin);
    const [failed, setFailed] = useState(false);

    return <Stack direction='row' spacing={2} sx={{alignItems: 'center', textAlign: 'left', p: 1, borderRadius: 2, bgcolor: 'action.hover'}}>
        {asset && !failed && <Link href={url} sx={{display: 'flex', flexShrink: 0}}>
            <Box component='img' src={'/install-' + asset + '.svg'} alt='QR code for the TableTune installation guide'
                width={123} height={123} onError={() => setFailed(true)}/>
        </Link>}
        <Stack sx={{minWidth: 0, gap: .5}}>
            <Typography variant='body2' sx={{fontWeight: 700}}>Install on your phone</Typography>
            {asset && !failed ? <Typography variant='caption' color='text.secondary'>
                {window.location.hostname === 'localhost' ? 'Local preview only. This link works on this computer.' :
                    'Scan with your camera to open the setup guide on your phone.'}
            </Typography> : <CopyTextButton value={url} label='Copy install link'/>}
        </Stack>
    </Stack>;
}

interface InstallAppDialogProps {
    open: boolean;
    onClose: () => void;
    onComplete?: () => void;
    showLogin?: boolean;
    /** For a page with nothing behind the guide but its background, which then stays sharp. */
    hideBackdrop?: boolean;
}

export default function InstallAppDialog({open, onClose, onComplete, showLogin, hideBackdrop}: InstallAppDialogProps) {
    const title = useId();
    const device = installationDevice(navigator);
    const current: Platform = device.ios ? 'ios' : device.mobile ? 'android' : 'desktop';
    const [platform, setPlatform] = useState<Platform>(current);
    const [accepted, setAccepted] = useState(false);
    const {prompt, busy, fallback, install} = useBrowserInstallation(() => setAccepted(true));
    const native = current === platform && !device.ios && !device.embedded && prompt && !accepted;
    const url = window.location.origin + '/welcome?install=1';

    useEffect(() => {
        if (!open) return;
        rememberGuide();
        const completed = () => setAccepted(true);

        window.addEventListener('appinstalled', completed);

        return () => window.removeEventListener('appinstalled', completed);
    }, [open]);

    useEffect(() => {
        if (accepted) onComplete?.();
    }, [accepted, onComplete]);

    // One above the bottom nav, which would cover the buttons of a guide that fills the phone.
    return <Dialog open={open && !isInstalled()} onClose={onClose} aria-labelledby={title} sx={{zIndex: 1401}} hideBackdrop={hideBackdrop}
        slotProps={{backdrop: {sx: {backdropFilter: 'blur(6px)'}},
            // On a phone the guide is the whole screen, with the curves. On larger screens it is a plain card.
            paper: {sx: theme => ({...curvedBackgroundSx(theme),
                [theme.breakpoints.up('sm')]: {background: theme.palette.mode === 'dark' ? '#161d2a' : theme.palette.background.paper},
                width: '100%', m: {xs: 0, sm: 1.5}, maxWidth: {xs: 'none', sm: 456},
                height: {xs: '100%', sm: 'auto'}, maxHeight: {xs: 'none', sm: 'calc(100% - 24px)'},
                borderRadius: {xs: 0, sm: 3}, border: {xs: 0, sm: 1}, borderColor: {sm: 'divider'}})}}}>
        <Box sx={{display: {sm: 'none'}}}><CurvedBackdrop/></Box>
        <DialogContent sx={{display: 'flex', flexDirection: 'column', gap: 1.5, textAlign: 'center',
            px: {xs: 2, sm: 3}, pt: 2, pb: 'max(16px, env(safe-area-inset-bottom))'}}>
            <IconButton aria-label='Close installation guide' onClick={onClose}
                sx={{position: 'absolute', top: 8, right: 8, width: 44, height: 44}}><CloseRounded/></IconButton>
            <Stack spacing={1.5} sx={{my: 'auto'}}>
                <Stack spacing={.5} sx={{alignItems: 'center'}}>
                    <InstallIcon size={48}/>
                    <Typography component='h2' id={title} variant='h6' sx={{fontWeight: 700}}>Install TableTune</Typography>
                    <Typography variant='body2' color='text.secondary'>Your venue, always within reach.</Typography>
                </Stack>
                {device.embedded && <AppBanner severity='info'>
                    Open this page in {device.browser} to install TableTune.
                    <CopyTextButton value={url} label='Copy install link'/>
                </AppBanner>}
                <Tabs aria-label='Installation device' variant='fullWidth' selectionFollowsFocus value={platform}
                    onChange={(_, value: Platform) => setPlatform(value)}
                    sx={{minHeight: 44, bgcolor: 'action.hover', borderRadius: 2, '& .MuiTabs-indicator': {display: 'none'},
                        '& .MuiTab-root': {minWidth: 0, minHeight: 44, px: .25, py: .5, fontSize: {xs: 12, sm: 14},
                            fontWeight: 600, textTransform: 'none', borderRadius: 2},
                        '& .MuiTab-root.Mui-selected': {bgcolor: 'background.paper', color: 'text.primary',
                            boxShadow: theme => 'inset 0 0 0 2px ' + theme.palette.primary.main},
                        '& .MuiTab-root.Mui-focusVisible': {outline: '2px dashed currentColor', outlineOffset: -5}}}>
                    {Object.entries(platforms).map(([id, label]) => <Tab key={id} id={title + id}
                        aria-controls={title + '-panel'} value={id} label={label}/>)}
                </Tabs>
                <Box role='tabpanel' id={title + '-panel'} aria-labelledby={title + platform}>
                    <InstallTutorial key={platform} platform={platform}/>
                </Box>
                {current === platform && (accepted || busy || fallback || native) && <Typography role='status' variant='body2'>
                    {accepted ? 'Open TableTune after installation.' : busy ? 'Confirm installation in your browser.' :
                        fallback ? 'Installation was not completed. You can try the steps above.' : 'Your browser asks once. Confirm with “Install”.'}
                </Typography>}
                {!device.mobile && <PhoneLink url={url}/>}
            </Stack>
            <Stack spacing={1.5}>
                {(native || busy || !showLogin || onComplete) && <Button variant='contained' disabled={busy}
                    onClick={native ? () => void install() : onComplete ?? onClose}
                    sx={{minHeight: 48, borderRadius: 1.5, textTransform: 'none', fontWeight: 700,
                        background: theme => theme.palette.gradientPrimary}}>
                    {native ? 'Install TableTune' : busy ? 'Installing…' : onComplete ? 'I have added it' : 'Got it'}
                </Button>}
                {showLogin && <Button href='/' variant='outlined' color='inherit'
                    sx={{textTransform: 'none', minHeight: 44, borderRadius: 1.5}}>Continue to login</Button>}
            </Stack>
        </DialogContent>
    </Dialog>;
}
