import type {ReactNode} from 'react';
import {Box, Button, Typography} from '@mui/material';
import type {SvgIconComponent} from '@mui/icons-material';
import {alpha, useTheme} from '@mui/material/styles';

const RADIUS = '30px';
/** The width of two tabs beside another button on the smallest phones. */
const TIGHT = '@container (max-width: 300px)';

interface PillTab<Value extends string> {
    value: Value;
    label: string;
    Icon: SvgIconComponent;
    /** A palette token, for a tab whose colour means something. */
    iconColor?: string;
    disabled?: boolean;
    /** Under the label. */
    detail?: ReactNode;
    /** Beside the label. */
    badge?: ReactNode;
}

interface PillTabsProps<Value extends string> {
    /** Names the group for screen readers. */
    label: string;
    tabs: readonly PillTab<Value>[];
    value: Value;
    /** For two tabs: percentage of the width for the first one where there is no room for two halves; the icons go there too. */
    tightFirstShare?: number;
    onChange: (value: Value) => void;
}

/** The parts of a page, as one rounded switch. */
function PillTabs<Value extends string>({label: groupLabel, tabs, value: current, tightFirstShare = 50, onChange}: PillTabsProps<Value>) {
    const {palette} = useTheme();
    const index = Math.max(0, tabs.findIndex(({value}) => value === current));
    const isPair = tabs.length === 2;
    const tightHighlight = index === 0
        ? {width: `${tightFirstShare}%`}
        : {width: `${100 - tightFirstShare}%`, transform: `translateX(${tightFirstShare}cqw)`};

    return (
        <Box role='group' aria-label={groupLabel} sx={{containerType: 'inline-size', width: '100%', maxWidth: {sm: 220 * tabs.length}}}>
            <Box
                sx={{
                    position: 'relative', display: 'grid', gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))`, borderRadius: RADIUS,
                    bgcolor: 'glassBackground', boxShadow: `inset 0 0 0 1px ${palette.glassBorder}`,
                    ...(isPair && {[TIGHT]: {gridTemplateColumns: `${tightFirstShare}% minmax(0, 1fr)`}}),
                }}
            >
                {/* One highlight for all tabs, so it slides across instead of jumping. */}
                <Box
                    aria-hidden
                    sx={{
                        position: 'absolute', top: 0, bottom: 0, left: 0, width: `${100 / tabs.length}%`, borderRadius: RADIUS,
                        // Moved by transform, which stays smooth while the page is busy loading the next part.
                        transform: `translateX(${index * 100 / tabs.length}cqw)`, transition: 'transform 280ms cubic-bezier(0.4, 0, 0.2, 1)',
                        border: 1, borderColor: alpha(palette.primary.main, 0.6),
                        background: `linear-gradient(110deg, ${alpha(palette.primary.main, 0.38)}, ${alpha(palette.secondary.main, 0.3)})`,
                        ...(isPair && {[TIGHT]: tightHighlight}),
                        '@media (prefers-reduced-motion: reduce)': {transition: 'none'},
                    }}
                />
                {tabs.map(({value, label, detail, badge, Icon, iconColor = 'primary.main', disabled}) => {
                    const selected = current === value;

                    return (
                        <Button
                            key={value}
                            aria-pressed={selected}
                            disabled={disabled}
                            onClick={() => { if (!selected) onChange(value); }}
                            sx={{
                                gap: {xs: isPair ? 1 : 0.5, sm: 1.75}, minWidth: 0, minHeight: 58, px: isPair ? 1 : 0.5, py: 0.75, borderRadius: RADIUS,
                                color: 'text.primary', textAlign: 'left', textTransform: 'none',
                            }}
                        >
                            <Icon
                                sx={{
                                    fontSize: {xs: 20, sm: 24}, flexShrink: 0, color: disabled ? 'inherit' : selected ? (palette.mode === 'light' ? 'primary.dark' : 'common.white') : iconColor,
                                    transition: 'color 280ms', [TIGHT]: {display: 'none'},
                                    // A phone has no room for three icons beside a count.
                                    ...(!isPair && {display: {xs: 'none', sm: 'block'}}),
                                }}
                            />
                            <Box sx={{minWidth: 0}}>
                                <Typography component='span' sx={{display: 'block', fontSize: {xs: '0.875rem', sm: '0.9375rem'}, fontWeight: 600, lineHeight: 1.4}}>
                                    {label}
                                </Typography>
                                {detail}
                            </Box>
                            {badge}
                        </Button>
                    );
                })}
            </Box>
        </Box>
    );
}

export default PillTabs;
