import {Box, Chip, Stack, Typography, useTheme} from '@mui/material';
import {alpha} from '@mui/material/styles';

import CardArrow from '@modules/app/components/CardArrow';
import CardFrame from '@modules/app/components/CardFrame';
import type {SettingsCardProps} from '@modules/settings/types';
import {comingSoonChipSx, resolveAccent} from '@modules/settings/styles/Settings.styles';

/** Entry of the settings page. With a destination the whole card is a link; without one it says "Coming soon". */
function SettingsCard({title, description, meta, metaIcon: MetaIcon, icon: Icon, accentToken, to}: SettingsCardProps): React.JSX.Element {
    const accent = resolveAccent(accentToken, useTheme());

    return (
        <CardFrame accentColor={accent} to={to} testId='settings-card'>
            <Stack direction='row' spacing={{xs: 1.5, sm: 2.5}} sx={{flex: 1, minWidth: 0}}>
                <Box
                    aria-hidden
                    sx={{
                        width: {xs: 52, sm: 72}, height: {xs: 52, sm: 72}, flexShrink: 0, display: 'grid', placeItems: 'center',
                        borderRadius: '18px', border: 1, borderColor: alpha(accent, 0.2), bgcolor: alpha(accent, 0.12), color: accent,
                    }}
                >
                    <Icon sx={{fontSize: {xs: 28, sm: 38}}} />
                </Box>
                <Stack spacing={0.75} sx={{flex: 1, minWidth: 0, alignItems: 'flex-start'}}>
                    {/* Only the title leaves room for the arrow; the lines below it use the full width. */}
                    <Typography component='h2' sx={{pr: 5, fontWeight: 700, fontSize: {xs: '1.15rem', sm: '1.35rem'}, lineHeight: 1.3}}>{title}</Typography>
                    <Typography variant='body2' sx={{pb: 1, color: 'text.secondary'}}>{description}</Typography>
                    <Stack
                        direction='row'
                        spacing={1}
                        // Pushed down, so the pills of cards in one row line up.
                        style={{marginTop: 'auto'}}
                        sx={{alignItems: 'center', maxWidth: '100%', px: 1.5, py: 0.75, borderRadius: '12px', border: 1, borderColor: alpha(accent, 0.18), bgcolor: alpha(accent, 0.08), color: accent}}
                    >
                        <MetaIcon aria-hidden sx={{fontSize: 18}} />
                        <Typography variant='body2' sx={{minWidth: 0, fontWeight: 600}}>{meta}</Typography>
                    </Stack>
                </Stack>
            </Stack>
            {to ? <CardArrow /> : <Chip size='small' label='Coming soon' sx={[comingSoonChipSx, {position: 'absolute', top: 14, right: 14}]} />}
        </CardFrame>
    );
}

export default SettingsCard;
