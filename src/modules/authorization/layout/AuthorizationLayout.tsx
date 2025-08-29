import React from 'react';
import {Avatar, Box, Container} from '@mui/material';
import {Outlet} from 'react-router-dom';

const AuthorizationLayout: React.FC = () => {
    return (
        <Container className='auth-layout' maxWidth='xs'>
            <Avatar
                src='/tabletune-logo.png'
                alt='Logo'
                variant='square'
                className='auth-layout__logo'
            />
            <Box className='auth-layout__content'>
                <Outlet/>
            </Box>
        </Container>
    );
};

export default AuthorizationLayout;
