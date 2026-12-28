import {Box, Button, Stack, Typography, useTheme} from '@mui/material';
import {alpha} from '@mui/material/styles';
import CheckRounded from '@mui/icons-material/CheckRounded';
import StarRounded from '@mui/icons-material/StarRounded';

import CardFrame from '@modules/app/components/CardFrame';
import StatusPill from '@modules/app/components/StatusPill';
import {LIMIT_ICONS, LIMIT_LABELS} from '@modules/settings/constants/billingPlans';
import {resolveAccent} from '@modules/settings/styles/Settings.styles';
import type {PlanCardProps} from '@modules/settings/types';
import {formatEuros, getAnnualSaving, getPrice, PLAN_LIMITS} from '@modules/settings/utils/billing';
import {formButtonSx} from '@utils/mui/formButtonSx';

function PlanCard({plan, period, selected, isRequested = false, onSelect}: PlanCardProps): React.JSX.Element {
    const accent = resolveAccent(plan.accentToken, useTheme());
    const isAnnual = period === 'annual';

    return (
        <Box
            component='article'
            aria-label={`${plan.name} plan`}
            sx={{height: '100%', borderRadius: '20px', outline: '2px solid', outlineColor: selected ? accent : 'transparent', '& > *': {height: '100%'}}}
        >
            <CardFrame accentColor={accent}>
                <Stack direction='row' sx={{alignItems: 'center', justifyContent: 'space-between', gap: 1, minHeight: 28}}>
                    <Typography component='h2' variant='h6' sx={{fontWeight: 700}}>{plan.name}</Typography>
                    {plan.recommended && <StatusPill label='Recommended' color={accent} Icon={StarRounded} />}
                </Stack>
                <Typography variant='body2' color='text.secondary'>{plan.tagline}</Typography>
                <Box>
                    <Stack direction='row' spacing={1} sx={{alignItems: 'baseline'}}>
                        <Typography sx={{fontWeight: 800, fontSize: '2.25rem', lineHeight: 1.1}}>{formatEuros(getPrice(plan, period))}</Typography>
                        <Typography variant='body2' color='text.secondary'>{isAnnual ? 'per year' : 'per month'}</Typography>
                    </Stack>
                    <Typography variant='body2' sx={{mt: 0.5, color: isAnnual ? 'success.main' : 'text.secondary'}}>
                        {isAnnual ? `You save ${formatEuros(getAnnualSaving(plan))} a year` : `or ${formatEuros(plan.annualPrice)} per year`}
                    </Typography>
                </Box>

                <Stack spacing={1} sx={{p: 1.5, borderRadius: '14px', bgcolor: alpha(accent, 0.08), border: 1, borderColor: alpha(accent, 0.18)}}>
                    {PLAN_LIMITS.map((key) => {
                        const Icon = LIMIT_ICONS[key];

                        return (
                            <Stack key={key} direction='row' spacing={1.25} sx={{alignItems: 'center'}}>
                                <Icon aria-hidden sx={{fontSize: 20, color: accent}} />
                                <Typography variant='body2' sx={{flex: 1}}>{LIMIT_LABELS[key]}</Typography>
                                <Typography variant='body2' sx={{fontWeight: 700}}>{plan.limits[key]}</Typography>
                            </Stack>
                        );
                    })}
                </Stack>

                <Stack component='ul' spacing={1} sx={{m: 0, p: 0, listStyle: 'none', flex: 1}}>
                    {plan.features.map((feature) => (
                        <Stack key={feature} component='li' direction='row' spacing={1.25} sx={{alignItems: 'flex-start'}}>
                            <CheckRounded aria-hidden sx={{fontSize: 18, mt: 0.125, color: accent}} />
                            <Typography variant='body2'>{feature}</Typography>
                        </Stack>
                    ))}
                </Stack>

                <Button
                    fullWidth
                    variant='outlined'
                    aria-pressed={selected}
                    disabled={isRequested}
                    startIcon={selected || isRequested ? <CheckRounded /> : undefined}
                    onClick={onSelect}
                    sx={{
                        ...formButtonSx, color: 'text.primary', borderColor: alpha(accent, 0.6),
                        ...(selected && {bgcolor: alpha(accent, 0.18)}),
                        '&:hover': {borderColor: accent, bgcolor: alpha(accent, 0.24)},
                    }}
                >
                    {isRequested ? `${plan.name} requested` : selected ? `${plan.name} selected` : `Choose ${plan.name}`}
                </Button>
            </CardFrame>
        </Box>
    );
}

export default PlanCard;
