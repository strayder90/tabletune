import {Alert, Snackbar} from '@mui/material';
import {InfoOutlined} from '@mui/icons-material';

function FloorPlanNotice({message, onClose}: {message: string | null; onClose: () => void}) {
    return (
        <Snackbar
            open={!!message}
            autoHideDuration={3000}
            onClose={onClose}
            anchorOrigin={{vertical: 'bottom', horizontal: 'center'}}
        >
            <Alert
                severity='info'
                icon={<InfoOutlined />}
                onClose={onClose}
                sx={(theme) => ({
                    borderRadius: 2,
                    borderLeft: `4px solid ${theme.palette.primary.main}`,
                    backgroundColor: theme.palette.backgroundInput,
                    color: theme.palette.text.primary,
                    '& .MuiAlert-icon': {color: theme.palette.primary.main},
                })}
            >
                {message}
            </Alert>
        </Snackbar>
    );
}

export default FloorPlanNotice;
