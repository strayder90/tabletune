import React from 'react';
import {Outlet} from 'react-router-dom';

import {LayoutRoot, Logo, Content} from '@modules/authorization/styles/AuthorizationLayout.styles';
import {logoSx} from '@utils/mui/logoSx';

function AuthorizationLayout(): React.JSX.Element {
    return (
        <LayoutRoot>
            <Logo
                src='/tabletune-logo.png'
                alt='Logo'
                variant='square'
                sx={logoSx}
            />
            <Content>
                <Outlet/>
            </Content>
        </LayoutRoot>
    );
}

export default AuthorizationLayout;
