import {useEffect, useState} from 'react';
import {Button} from '@mui/material';
import InstallMobileRounded from '@mui/icons-material/InstallMobileRounded';

import {preloadable} from '@utils/preloadable';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import AppBanner from '@modules/app/components/AppBanner';
import {claimReminder} from '@utils/installReminder';
import {installationDevice} from '@utils/device';
import {isInstalled} from '@utils/installation';

const InstallAppDialog = preloadable(() => import('@modules/app/components/installation/InstallAppDialog'),
    <LoadingSpinner inline label='Loading installation guide'/>);

/** Settings is always manual. Only a settled mobile dashboard supplies a reminder user. */
export default function InstallAccess({reminderFor}: {reminderFor?: string}) {
    const [open, setOpen] = useState(false);
    const [visible, setVisible] = useState(!reminderFor);
    const [installed, setInstalled] = useState(isInstalled);

    useEffect(() => {
        const done = () => setInstalled(true);

        window.addEventListener('appinstalled', done);

        return () => window.removeEventListener('appinstalled', done);
    }, []);

    useEffect(() => {
        if (!reminderFor || installed || visible || !installationDevice(navigator).mobile) return;

        let timer: number;
        const schedule = () => {
            window.clearTimeout(timer);
            timer = window.setTimeout(() => {
                if (document.hidden || document.querySelector('[aria-modal="true"], input:focus, textarea:focus, [contenteditable]:focus')) return;

                if (claimReminder(reminderFor)) setVisible(true);
            }, 8000);
        };
        const events = ['pointerdown', 'keydown', 'scroll', 'visibilitychange'];

        schedule();
        events.forEach(event => document.addEventListener(event, schedule, true));

        return () => {
            window.clearTimeout(timer);
            events.forEach(event => document.removeEventListener(event, schedule, true));
        };
    }, [installed, visible, reminderFor]);

    if (installed || !visible) return null;
    const button = <Button startIcon={<InstallMobileRounded/>} variant={reminderFor ? 'text' : 'outlined'}
        onClick={() => setOpen(true)} sx={{textTransform: 'none', minHeight: 44, mt: reminderFor ? 0 : 2}}>Install TableTune</Button>;

    return <>
        {reminderFor ? <AppBanner severity='info' role='status' icon={false} onClose={() => setVisible(false)}
            sx={{alignItems: 'center', '& .MuiAlert-message': {py: 0}}}>{button}</AppBanner> : button}
        {open && <InstallAppDialog open onClose={() => {
            setOpen(false);

            if (reminderFor) setVisible(false);
        }}/>}
    </>;
}
