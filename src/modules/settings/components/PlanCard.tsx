import {Box, Button, Stack, Typography, useTheme} from '@mui/material';
import {alpha, lighten} from '@mui/material/styles';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import CheckRounded from '@mui/icons-material/CheckRounded';
import StarRounded from '@mui/icons-material/StarRounded';

import {LIMIT_ICONS, LIMIT_LABELS} from '@modules/settings/constants/billingPlans';
import {orbitSx, planCardSx, recommendedBadgeSx} from '@modules/settings/styles/PlanCard.styles';
import {resolveAccent} from '@modules/settings/styles/Settings.styles';
import type {PlanCardProps} from '@modules/settings/types';
import {formatEuros, getAnnualSaving, getPrice, PLAN_LIMITS} from '@modules/settings/utils/billing';
import {formButtonSx} from '@utils/mui/formButtonSx';

/** Looks like the plans on the website (`Pricing.astro` in tabletune-website). A direct child of `PlanCards`, whose rows it uses. */
function PlanCard({plan, period, selected = false, isRequested = false, onSelect}: PlanCardProps): React.JSX.Element {
    const theme = useTheme();
    const own = resolveAccent(plan.accentToken, theme);
    const accent = theme.palette.mode === 'light' ? own : lighten(own, 0.35);
    const isAnnual = period === 'annual';
    const isMarked = selected || isRequested;

    return (
        <Box component='article' aria-label={`${plan.name} plan`} sx={planCardSx(accent, {selected, recommended: Boolean(plan.recommended)})}>
            {plan.recommended && (
                <>
                    <Box aria-hidden sx={orbitSx(accent)} />
                    <Box sx={recommendedBadgeSx}><StarRounded aria-hidden sx={{fontSize: 15}} />Recommended</Box>
                </>
            )}
            <Typography component='h2' sx={{fontWeight: 650, fontSize: '1.55rem', lineHeight: 1.3, mb: 1}}>{plan.name}</Typography>
            <Typography>{plan.tagline}</Typography>
            <Box sx={{my: 1.75}}>
                <Stack direction='row' spacing={1.25} sx={{alignItems: 'baseline'}}>
                    <Typography sx={{fontWeight: 700, fontSize: '2.6rem', lineHeight: 1.2, letterSpacing: '-0.05em'}}>{formatEuros(getPrice(plan, period))}</Typography>
                    <Typography>{isAnnual ? 'per year' : 'per month'}</Typography>
                </Stack>
                <Typography variant='body2' sx={{color: isAnnual ? 'success.main' : 'text.secondary'}}>
                    {isAnnual ? `You save ${formatEuros(getAnnualSaving(plan))} a year` : `or ${formatEuros(plan.annualPrice)} per year`}
                </Typography>
            </Box>

            <Stack spacing={1.125} sx={{p: 2, borderRadius: '14px', bgcolor: alpha(accent, 0.08)}}>
                {PLAN_LIMITS.map((key) => {
                    const Icon = LIMIT_ICONS[key];

                    return (
                        <Stack key={key} direction='row' spacing={1.25} sx={{alignItems: 'center'}}>
                            <Icon aria-hidden sx={{fontSize: 22, color: accent}} />
                            <Typography sx={{flex: 1}}>{LIMIT_LABELS[key]}</Typography>
                            <Typography sx={{fontWeight: 700}}>{plan.limits[key]}</Typography>
                        </Stack>
                    );
                })}
            </Stack>

            <Stack component='ul' spacing={1.5} sx={{mt: 3, mb: 4, p: 0, listStyle: 'none'}}>
                {plan.features.map((feature) => (
                    <Stack key={feature} component='li' direction='row' spacing={1.25} sx={{alignItems: 'flex-start'}}>
                        <CheckRounded aria-hidden sx={{fontSize: 20, mt: 0.25, color: accent}} />
                        <Typography>{feature}</Typography>
                    </Stack>
                ))}
            </Stack>

            <Button
                fullWidth
                variant='outlined'
                aria-pressed={selected}
                disabled={isRequested}
                startIcon={isMarked ? <CheckRounded /> : undefined}
                endIcon={isMarked ? undefined : <ArrowForwardRounded sx={{color: accent}} />}
                onClick={onSelect}
                sx={{
                    ...formButtonSx, minHeight: 54, borderRadius: '12px', fontSize: '0.95rem', color: 'text.primary', borderColor: accent,
                    ...(selected && {bgcolor: alpha(accent, 0.18)}),
                    '&:hover': {borderColor: accent, bgcolor: alpha(accent, 0.24)},
                }}
            >
                {isRequested ? `${plan.name} requested` : selected ? `${plan.name} selected` : `Choose ${plan.name}`}
            </Button>
        </Box>
    );
}

export default PlanCard;
