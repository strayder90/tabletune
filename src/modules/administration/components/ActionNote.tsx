import {Typography} from '@mui/material';
import InfoOutlined from '@mui/icons-material/InfoOutlined';

/** One line under the fields of a window that says what the main button does. */
function ActionNote({children}: {children: string}) {
    return (
        <Typography variant='body2' sx={{display: 'flex', gap: 1.5, color: 'text.secondary', overflowWrap: 'anywhere'}}>
            <InfoOutlined sx={{color: 'text.disabled', fontSize: 22}} />
            {children}
        </Typography>
    );
}

export default ActionNote;
