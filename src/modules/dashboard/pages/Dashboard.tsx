import React from 'react';
import {Alert, Button, Typography, Box} from '@mui/material';

import {useDashboardActions} from '@modules/dashboard/hooks/useDashboardActions';

function Dashboard(): React.JSX.Element {
    const {handleLogout, isLoggingOut, logoutError} = useDashboardActions();

    return (
        <Box>
            <Typography variant='h4' gutterBottom sx={{color: '#ffffff'}}>
                Welcome to the Dashboard
            </Typography>
            <Typography sx={{color: '#ffffff'}}>
                This page is protected and requires authentication.
            </Typography>
            {logoutError ? <Alert severity='error' sx={{mt: 2}}>{logoutError}</Alert> : null}
            <Button variant='contained' onClick={handleLogout} sx={{mt: 2}} disabled={isLoggingOut}>
                Log Out
            </Button>
        </Box>
    );
}

export default Dashboard;
