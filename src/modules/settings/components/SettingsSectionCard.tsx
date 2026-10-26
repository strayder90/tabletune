import {useId} from 'react';
import {Card, CardContent, Typography} from '@mui/material';

import {settingsCardSx, settingsSectionContentSx} from '@modules/settings/styles/Settings.styles';
import type {SettingsSectionCardProps} from '@modules/settings/types';

/**
 * A titled settings section — the shared surface of every settings sub-page.
 *
 * `Card component='section'` + `aria-labelledby` (pointing at the heading) turns
 * each section into a named landmark, so a screen-reader user can jump between
 * "Password", "Email address" and the rest instead of walking the whole page.
 * The heading keeps the card look (`h6`) while being a real section heading
 * (`h2`), and `height: 'auto'` overrides the grid card surface's `height: 100%`
 * — these sections are stacked, not gridded, so they must size to their content.
 *
 * Purely presentational: no state, no data access, no handlers.
 */
function SettingsSectionCard({title, children}: SettingsSectionCardProps): React.JSX.Element {
    const headingId = useId();

    return (
        <Card component='section' aria-labelledby={headingId} sx={[settingsCardSx, {height: 'auto'}]}>
            <CardContent sx={settingsSectionContentSx}>
                <Typography id={headingId} component='h2' variant='h6' sx={{fontWeight: 600, mb: 2}}>
                    {title}
                </Typography>
                {children}
            </CardContent>
        </Card>
    );
}

export default SettingsSectionCard;
