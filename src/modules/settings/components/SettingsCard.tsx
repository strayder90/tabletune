import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Typography from '@mui/material/Typography';
import {useTheme} from '@mui/material/styles';
import {alpha} from '@mui/material/styles';
import {ChevronRight} from '@mui/icons-material';
import {Link} from 'react-router-dom';

import type {SettingsCardProps} from '@modules/settings/types';
import {comingSoonChipSx, resolveAccent, settingsCardHoverSx, settingsCardSx} from '@modules/settings/styles/Settings.styles';

/**
 * Settings catalogue card.
 *
 * Three visual variants share one surface (`settingsCardSx`):
 * - **Navigable** (has `to`): whole card is a Link (CardActionArea), hover
 *   lifts border+shadow, chevron in the meta row.
 * - **Coming soon**: same layout minus link/chevron/hover — NOT focusable.
 * - **Wide**: horizontal strip at every breakpoint (subscription/billing),
 *   chip vertically centered, no chevron.
 */
function SettingsCard({title, description, meta, icon: Icon, accentToken, to, wide}: SettingsCardProps): React.JSX.Element {
    const theme = useTheme();
    const accent = resolveAccent(accentToken, theme);

    // Coming-soon is derived SOLELY from the absence of a destination — the one
    // invariant that keeps a placeholder from ever becoming navigable.
    const isComingSoon = !to;
    const isNavigable = Boolean(to);
    const isWide = Boolean(wide);

    const iconTileSize = isWide ? {xs: 44, sm: 48} : {xs: 40, sm: 44};

    const iconTile = (
        <Box
            aria-hidden
            sx={{
                width: iconTileSize,
                height: iconTileSize,
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                backgroundColor: alpha(accent, 0.12),
            }}
        >
            <Icon aria-hidden sx={{fontSize: {xs: 20, sm: 22}, color: accent}} />
        </Box>
    );

    const textColumn = (
        <Box sx={{display: 'flex', flex: 1, minWidth: 0, flexDirection: 'column', ...(isWide ? {maxWidth: {sm: 640}} : {})}}>
            <Typography
                variant='h6'
                title={title}
                sx={{
                    fontWeight: 600,
                    fontSize: {xs: '0.9375rem', sm: '1rem'},
                    color: 'text.primary',
                    minWidth: 0,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                }}
            >
                {title}
            </Typography>
            <Typography
                variant='body2'
                title={description}
                sx={{
                    mt: 0.5,
                    fontSize: {xs: '0.75rem', sm: '0.8125rem'},
                    color: 'textMuted',
                    lineHeight: 1.4,
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                    minHeight: '2.5em',
                }}
            >
                {description}
            </Typography>
            <Box sx={{display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.75}}>
                <Typography
                    variant='caption'
                    title={meta}
                    sx={{
                        fontWeight: 600,
                        fontSize: {xs: '0.6875rem', sm: '0.75rem'},
                        color: accent,
                        flex: 1,
                        minWidth: 0,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                    }}
                >
                    {meta}
                </Typography>
                {isNavigable && (
                    <ChevronRight aria-hidden sx={{fontSize: {xs: 18, sm: 20}, color: 'text.disabled', flexShrink: 0}} />
                )}
            </Box>
            {isComingSoon && !isWide && (
                <Chip size='small' label='Coming soon' sx={[comingSoonChipSx, {mt: 0.75, alignSelf: 'flex-start'}]} />
            )}
        </Box>
    );

    const cardContent = (
        <CardContent sx={{p: 2, '&:last-child': {pb: 2}}}>
            <Box
                sx={isWide
                    ? {display: 'flex', alignItems: 'center', gap: {xs: 1.5, sm: 2}}
                    : {display: 'flex', alignItems: 'flex-start', gap: {xs: 1.25, sm: 1.5}}}
            >
                {iconTile}
                {textColumn}
                {isComingSoon && isWide && (
                    <Chip size='small' label='Coming soon' sx={comingSoonChipSx} />
                )}
            </Box>
        </CardContent>
    );

    if (isNavigable && to) {
        return (
            <Card sx={[settingsCardSx, settingsCardHoverSx(theme)]}>
                <CardActionArea component={Link} to={to} sx={{display: 'block'}}>
                    {cardContent}
                </CardActionArea>
            </Card>
        );
    }

    return (
        <Card sx={[settingsCardSx, {cursor: 'default'}]}>
            {cardContent}
        </Card>
    );
}

export default SettingsCard;
