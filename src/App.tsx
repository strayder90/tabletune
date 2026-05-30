import React from 'react';

import AppUpdateNotification from '@modules/app/components/AppUpdateNotification';

import TabletuneRouter from './TabletuneRouter';

function App(): React.JSX.Element {
    return (
        <>
            <TabletuneRouter />
            <AppUpdateNotification />
        </>
    );
}

export default App;
