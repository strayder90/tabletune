import {Box, Typography} from '@mui/material';

function BackgroundSwatch({color, size = 20}: {color: string; size?: number}) {
    return (
        <Box sx={{display: 'inline-flex', alignItems: 'center', gap: 1}}>
            <Box sx={{width: size, height: size, borderRadius: '50%', bgcolor: color, border: 1, borderColor: 'borderLight', flexShrink: 0}}/>
            <Typography variant='body2' sx={{color: 'text.secondary'}}>{color}</Typography>
        </Box>
    );
}

export default BackgroundSwatch;
