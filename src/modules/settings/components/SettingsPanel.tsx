import {useId} from 'react';
import {Box, Stack, Typography} from '@mui/material';

import {dangerIconTileSx, dangerPanelSx, gradientPanelSx, panelIconTileSx, tintedTextSx} from '@modules/settings/styles/GradientPanel.styles';
import type {SettingsPanelProps} from '@modules/settings/types';

/** Section of a settings page: gradient border, and an icon beside the title and its explanation. */
function SettingsPanel({title, helper, Icon, danger = false, children}: SettingsPanelProps): React.JSX.Element {
    const headingId = useId();

    return (
        <Box component='section' aria-labelledby={headingId} sx={danger ? dangerPanelSx : gradientPanelSx}>
            <Stack spacing={2.5} sx={{p: {xs: 2, sm: 3}}}>
                <Stack direction='row' spacing={{xs: 1.5, sm: 2.5}} sx={{alignItems: 'center'}}>
                    <Box aria-hidden sx={[danger ? dangerIconTileSx : panelIconTileSx, {width: {xs: 52, sm: 64}, height: {xs: 48, sm: 56}, borderRadius: '16px'}]}>
                        <Icon sx={{fontSize: 32}} />
                    </Box>
                    <Box sx={{minWidth: 0}}>
                        <Typography id={headingId} component='h2' sx={{fontWeight: 700, fontSize: {xs: '1.2rem', sm: '1.35rem'}, lineHeight: 1.3}}>
                            {title}
                        </Typography>
                        <Typography variant='body2' sx={tintedTextSx}>{helper}</Typography>
                    </Box>
                </Stack>
                {children}
            </Stack>
        </Box>
    );
}

export default SettingsPanel;
