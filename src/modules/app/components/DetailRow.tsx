import type {ReactNode} from 'react';
import {Stack, Typography} from '@mui/material';
import type {SvgIconComponent} from '@mui/icons-material';

interface DetailRowProps {
    label: string;
    Icon: SvgIconComponent;
    iconColor?: string;
    children: ReactNode;
}

/** Icon and label on the left, the value on the right. */
function DetailRow({label, Icon, iconColor = 'primary.main', children}: DetailRowProps) {
    return (
        <Stack direction='row' spacing={1.5} sx={{alignItems: 'center'}}>
            <Icon sx={{fontSize: 20, color: iconColor}} />
            <Stack className='detail-row' direction='row' spacing={2} sx={{
                flex: 1, minWidth: 0, minHeight: 33, py: 0.25, alignItems: 'center', justifyContent: 'space-between',
            }}>
                <Typography variant='body2' sx={{color: 'text.secondary', flexShrink: 0}}>{label}</Typography>
                <Typography component='div' variant='body2' sx={{textAlign: 'right', minWidth: 0, overflowWrap: 'anywhere'}}>{children}</Typography>
            </Stack>
        </Stack>
    );
}

export default DetailRow;
