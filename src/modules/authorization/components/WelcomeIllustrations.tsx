import {Box} from '@mui/material';
import {alpha} from '@mui/material/styles';

import {WelcomePanel} from '@modules/authorization/styles/Welcome.styles';

/** Decorative app grid. The installed shortcut uses the real Table Tune icon. */
export function HomeScreenIllustration() {
    return <WelcomePanel role='img' aria-label='Table Tune icon highlighted on your Home Screen'
        sx={{justifyContent: 'center', py: 2.5}}>
        <Box sx={{display: 'grid', gridTemplateColumns: 'repeat(3, 48px)', gap: 2}}>
            {Array.from({length: 6}, (_, i) => <Box key={i} sx={theme => ({
                width: 48, height: 48, borderRadius: 1.5,
                ...(i === 4 ? {outline: '2px solid', outlineColor: theme.palette.primary.main, outlineOffset: 2} : {bgcolor: alpha(theme.palette.text.secondary, .2)}),
            })}>
                {i === 4 && <Box component='img' src='/favicon.svg' alt='' sx={{display: 'block', width: '100%', height: '100%'}}/>}
            </Box>)}
        </Box>
    </WelcomePanel>;
}
