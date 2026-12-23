import {Box, Button, Tooltip, Typography} from '@mui/material';
import {ArrowDownToLine, ArrowUpToLine} from 'lucide-react';

interface Props {
    /** Where the object is now, counted from the back. */
    index: number;
    last: number;
    disabled: boolean;
    onMove: (_destination: number) => void;
}

export function LayerOrderControls({index, last, disabled, onMove}: Props) {
    return <Box role='group' aria-label='Layer order'>
        <Typography component='h3' variant='body2' color='text.secondary' sx={{fontWeight: 600}}>Layer order</Typography>
        <Box sx={{display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 1, mt: 1}}>
            {([
                ['Send to back', ArrowDownToLine, 0],
                ['Bring to front', ArrowUpToLine, last],
            ] as const).map(([label, Icon, destination]) => (
                <Tooltip key={label} title={label} placement='top' arrow>
                    <span><Button variant='outlined' color='inherit' startIcon={<Icon size={16}/>}
                        sx={{textTransform: 'none', minWidth: 0, width: '100%', px: 0.5}}
                        disabled={disabled || destination === index} onClick={() => onMove(destination)}>
                        {label}
                    </Button></span>
                </Tooltip>
            ))}
        </Box>
    </Box>;
}
