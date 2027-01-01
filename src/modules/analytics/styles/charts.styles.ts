import type {Theme} from '@mui/material/styles';
import {chartsTooltipClasses} from '@mui/x-charts';

export function chartSx(theme: Theme) {
    return {
        width: '100%',
        minWidth: 0,
        [`& .${chartsTooltipClasses.paper}`]: {
            backgroundColor: 'backgroundSurfaceLight',
            color: 'text.primary',
            border: '1px solid',
            borderColor: 'borderPrimary',
        },
        [`& .${chartsTooltipClasses.cell}`]: {
            color: 'text.primary',
        },
        [`& .${chartsTooltipClasses.valueCell}`]: {
            color: theme.palette.text.primary,
        },
    };
}

export function tickLabelStyle(theme: Theme) {
    return {fill: theme.palette.text.secondary, fontSize: 11};
}

export function axisLabelStyle(theme: Theme) {
    return {fill: theme.palette.text.secondary, fontSize: 12};
}

/** An axis that counts: whole numbers from zero up. Without an end of its own, a chart of zeros makes one up and shows "0.000000". */
export function countAxis(theme: Theme, label: string, counts: readonly number[]) {
    const highest = counts.reduce((max, count) => Math.max(max, count), 0);

    return {
        min: 0,
        ...(highest === 0 ? {max: 5} : {}),
        tickMinStep: Math.max(1, Math.ceil(highest / 5)),
        tickLabelStyle: tickLabelStyle(theme),
        label,
        labelStyle: axisLabelStyle(theme),
    };
}
