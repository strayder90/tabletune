import React from 'react';
import {Outlet} from 'react-router-dom';

import CurvedBackdrop from '@modules/app/components/CurvedBackdrop';
import {LayoutRoot, Logo, Content} from '@modules/authorization/styles/AuthorizationLayout.styles';

function AuthorizationLayout(): React.JSX.Element {
    return (
        <LayoutRoot>
            <CurvedBackdrop />
            <Logo alt='Logo' />
            <Content>
                <Outlet/>
            </Content>
        </LayoutRoot>
    );
}

export default AuthorizationLayout;
