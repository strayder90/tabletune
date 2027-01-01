import {Box, ButtonBase, Skeleton, Stack, Typography} from '@mui/material';
import type {SvgIconComponent} from '@mui/icons-material';
import {alpha} from '@mui/material/styles';

import type {LoadState} from '@modules/administration/hooks/usePaymentSources';

interface OverviewMetricCardProps {
    label: string;
    Icon: SvgIconComponent;
    /** A colour value, not a palette name. */
    color: string;
    state: LoadState;
    /** Only looked at when `state` is `ready`. */
    value: string;
    description: string;
    onOpen: () => void;
    /** Reads the number, for the first time or after a failure. */
    onLoad: () => void;
}

const INSTEAD = {
    idle: {value: '—', description: 'Load payments'},
    failed: {value: 'Not loaded', description: 'Try again'},
} as const;

/** One number of the Overview. The whole card opens what it counts, or loads it when it is not there. */
function OverviewMetricCard({label, Icon, color, state, value, description, onOpen, onLoad}: OverviewMetricCardProps) {
    const isReady = state === 'ready';
    const shown = state === 'idle' || state === 'failed' ? INSTEAD[state] : {value, description};
    const isLoading = state === 'loading';

    return (
        <ButtonBase
            disabled={isLoading}
            aria-busy={isLoading}
            aria-label={isLoading ? `${label}: loading` : `${label}: ${shown.value}. ${shown.description}`}
            onClick={isReady ? onOpen : onLoad}
            sx={{
                containerType: 'inline-size', display: 'block', width: '100%', minWidth: 0, minHeight: {xs: 124, md: 161}, p: {xs: 1.5, md: 2.5}, textAlign: 'left',
                borderRadius: '16px', border: 1, borderColor: 'borderPrimary', bgcolor: 'backgroundSurface', color: 'text.primary',
                transition: 'border-color 160ms ease, box-shadow 160ms ease',
                '&:hover': {borderColor: alpha(color, 0.6), boxShadow: `0 6px 20px ${alpha(color, 0.12)}`},
                '&.Mui-focusVisible': {outline: '2px solid', outlineColor: 'primary.light', outlineOffset: 2},
                '@media (prefers-reduced-motion: reduce)': {transition: 'none'},
            }}
        >
            <Stack sx={{height: '100%', justifyContent: 'space-between', gap: {xs: 0.75, md: 1.25}}}>
                <Stack direction='row' spacing={1} sx={{alignItems: 'flex-start', justifyContent: 'space-between'}}>
                    <Typography component='span' sx={{fontSize: {xs: '0.8125rem', md: '0.9375rem'}, lineHeight: 1.35, fontWeight: 500, color: 'text.secondary', minWidth: 0}}>
                        {label}
                    </Typography>
                    <Box component='span' sx={{display: 'grid', placeItems: 'center', flexShrink: 0, width: {xs: 30, md: 40}, height: {xs: 30, md: 40}, borderRadius: '10px', color, bgcolor: alpha(color, 0.14)}}>
                        <Icon sx={{fontSize: {xs: 18, md: 22}}} />
                    </Box>
                </Stack>
                {/* By the width of the card, so that a million still fits into half a phone. */}
                <Typography component='span' sx={{
                    display: 'block', fontSize: state === 'failed' ? '1.125rem' : 'clamp(1.1rem, 15.5cqi, 2.125rem)', lineHeight: 1.2, fontWeight: 750,
                    fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.02em',
                }}>
                    {isLoading ? <Skeleton width='55%' /> : shown.value}
                </Typography>
                <Typography component='span' sx={{display: 'block', fontSize: {xs: '0.75rem', md: '0.8125rem'}, lineHeight: 1.4, color: isReady || isLoading ? 'textMuted' : 'primary.light', fontWeight: isReady || isLoading ? 400 : 600}}>
                    {isLoading ? <Skeleton width='80%' /> : shown.description}
                </Typography>
            </Stack>
        </ButtonBase>
    );
}

export default OverviewMetricCard;
