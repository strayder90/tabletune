import {Box, Stack, Typography} from '@mui/material';
import ChevronRight from '@mui/icons-material/ChevronRight';
import {alpha} from '@mui/material/styles';

import type {AttentionItem} from '@modules/administration/utils/attention';

/** What one line of "Needs attention" and of the notifications says. Whatever it stands in takes the click. */
function AttentionRow({item: {label, Icon, color, count}}: {item: AttentionItem}) {
    return (
        <Stack direction='row' spacing={1.5} sx={{alignItems: 'center', width: '100%', minWidth: 0}}>
            <Box component='span' sx={({palette}) => ({
                display: 'grid', placeItems: 'center', flexShrink: 0, width: 34, height: 34, borderRadius: '10px', color: palette[color].main, bgcolor: alpha(palette[color].main, 0.14),
            })}>
                <Icon sx={{fontSize: 19}} />
            </Box>
            <Typography component='span' sx={{flex: 1, minWidth: 0, fontSize: '0.9rem', fontWeight: 500, lineHeight: 1.3}}>{label}</Typography>
            <Box component='span' sx={({palette}) => ({
                flexShrink: 0, minWidth: 28, px: 1, py: 0.25, borderRadius: '999px', textAlign: 'center', fontSize: '0.8125rem', fontWeight: 700, fontVariantNumeric: 'tabular-nums',
                color: palette.mode === 'light' ? palette.text.primary : palette[color].light, bgcolor: alpha(palette[color].main, 0.16), border: `1px solid ${alpha(palette[color].main, 0.35)}`,
            })}>
                {count > 99 ? '99+' : count}
            </Box>
            <ChevronRight aria-hidden sx={{fontSize: 20, color: 'textMuted', flexShrink: 0}} />
        </Stack>
    );
}

export default AttentionRow;
