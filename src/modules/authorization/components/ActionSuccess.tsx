import {useState} from 'react';
import {Button, Dialog, Stack, Typography} from '@mui/material';
import CheckRounded from '@mui/icons-material/CheckRounded';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';

import {ActionButton} from '@modules/authorization/styles/AuthAction.styles';
import {isInstalled} from '@utils/installation';
import {preloadable} from '@utils/preloadable';

const InstallAppDialog = preloadable(() => import('@modules/app/components/installation/InstallAppDialog'),
    <Typography role='status'>Opening installation guide…</Typography>);

export default function ActionSuccess({title, setup}: {title: string; setup: boolean}) {
    const [installing, setInstalling] = useState(false);
    const offer = setup && !isInstalled();

    return <>
        {installing ? <InstallAppDialog open showLogin hideBackdrop onClose={() => setInstalling(false)}/> :
            <Dialog open hideBackdrop aria-labelledby='action-complete' slotProps={{
                paper: {sx: {m: 2, width: '100%', maxWidth: 480, borderRadius: '24px', border: 1, borderColor: 'divider',
                    background: theme => theme.palette.mode === 'dark' ? '#161d2a' : theme.palette.background.paper}},
            }}>
                <Stack spacing={2} sx={{p: {xs: 3, sm: 5}, textAlign: 'center', alignItems: 'center'}}>
                    <CheckRounded sx={{fontSize: 64, p: 1, borderRadius: '50%', color: '#06291c', bgcolor: '#44dfaa',
                        boxShadow: '0 0 0 9px #44dfaa20, 0 0 0 18px #44dfaa0a, 0 0 50px #44dfaa44'}}/>
                    <Typography component='h1' variant='h5' id='action-complete' sx={{fontWeight: 700, pt: 2}}>{title}</Typography>
                    <Typography color='text.secondary' sx={{pb: 1}}>
                        {offer ? 'You can now install TableTune and sign in to your account.' : 'You can now sign in to your account.'}
                    </Typography>
                    {offer && <ActionButton variant='contained' fullWidth onClick={() => setInstalling(true)}
                        startIcon={<FileDownloadOutlined/>} endIcon={<ArrowForwardRounded/>}>Install TableTune</ActionButton>}
                    <Button href='/' variant={offer ? 'outlined' : 'contained'} color={offer ? 'inherit' : 'primary'} fullWidth
                        sx={{minHeight: 48, borderRadius: '14px', textTransform: 'none'}}>Continue to login</Button>
                </Stack>
            </Dialog>}
    </>;
}
