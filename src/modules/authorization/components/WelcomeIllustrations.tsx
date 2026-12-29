import {Box, Stack, Typography} from '@mui/material';
import {alpha} from '@mui/material/styles';
import ChevronLeftRounded from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import IosShareRounded from '@mui/icons-material/IosShareRounded';
import MenuBookOutlined from '@mui/icons-material/MenuBookOutlined';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';

import {WelcomePanel} from '@modules/authorization/styles/Welcome.styles';
import {logoSx} from '@utils/mui/logoSx';

/** A simplified Safari toolbar highlights the control named in the instructions below. */
export function SafariShareIllustration() {
    return <Box role='img' aria-label='Safari toolbar with the Share button highlighted'
        sx={{display: 'flex', alignItems: 'center', justifyContent: 'space-around', p: 1.5,
            borderRadius: 2, bgcolor: 'grey.200', color: 'grey.700'}}>
        <ChevronLeftRounded/><ChevronRightRounded/>
        <Box sx={{display: 'flex', p: 1, color: 'primary.main', border: '2px solid', borderColor: 'primary.main', borderRadius: '50%'}}>
            <IosShareRounded/>
        </Box>
        <MenuBookOutlined/><ContentCopyOutlined/>
    </Box>;
}

export function InstallAppIllustration() {
    return <WelcomePanel sx={{flexDirection: 'column', py: 3, textAlign: 'center'}}>
        <Box component='img' src='/tabletune-logo.png' alt='' sx={[{width: 64, height: 64, objectFit: 'contain',
            border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 1}, logoSx]}/>
        <Typography sx={{fontWeight: 600}}>Table Tune</Typography>
        <Typography variant='body2' color='text.secondary' sx={{overflowWrap: 'anywhere'}}>Install directly from your browser</Typography>
    </WelcomePanel>;
}

/** Decorative app grid. The installed shortcut uses the real Table Tune logo. */
export function HomeScreenIllustration() {
    return <WelcomePanel role='img' aria-label='Table Tune icon highlighted on your Home Screen'
        sx={{justifyContent: 'center', py: 2.5}}>
        <Box sx={{display: 'grid', gridTemplateColumns: 'repeat(3, 48px)', gap: 2}}>
            {Array.from({length: 6}, (_, i) => <Box key={i} sx={theme => ({
                width: 48, height: 48, borderRadius: 1.5,
                bgcolor: i === 4 ? 'background.default' : alpha(theme.palette.text.secondary, .2),
                ...(i === 4 ? {border: '2px solid', borderColor: 'primary.main', p: .75} : {}),
            })}>
                {i === 4 && <Box component='img' src='/tabletune-logo.png' alt='' sx={[{width: '100%', height: '100%', objectFit: 'contain'}, logoSx]}/>}
            </Box>)}
        </Box>
    </WelcomePanel>;
}

export function IPhoneInstallSteps() {
    const instructions = ['Tap the Share button, marked above', 'Choose Add to Home Screen.', 'Tap Add.'];

    return <Stack component='ol' spacing={1.25} sx={{p: 0, m: 0, listStyle: 'none'}}>
        {instructions.map((text, i) => <WelcomePanel as='li' key={text}>
            <Box component='span' sx={theme => ({width: 24, height: 24, flexShrink: 0, borderRadius: '50%',
                bgcolor: alpha(theme.palette.primary.main, .25), color: 'primary.light',
                display: 'grid', placeItems: 'center', fontSize: 13, fontWeight: 600})}>{i + 1}</Box>
            <Typography variant='body2'>{text}</Typography>
        </WelcomePanel>)}
    </Stack>;
}
