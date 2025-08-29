import React from 'react';
import {Avatar, Box, Container} from '@mui/material';
import {Outlet} from 'react-router-dom';

const AuthorizationLayout: React.FC = () => {
    return (
        <Container
            className='--auth-container'
            maxWidth='xs'
            sx={{
                mt: 8,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
            }}
        >
            <Avatar
                src='/tabletune-logo.png'
                alt='Logo'
                sx={{width: 514, height: 514, mb: 2}}
                variant='square'
            />
            <Box sx={{width: '100%'}}>
                <Outlet/>
            </Box>
        </Container>
    );
};

export default AuthorizationLayout;
