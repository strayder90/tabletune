import React from 'react';

import AppUpdateNotification from '@modules/app/components/AppUpdateNotification';
import GlobalErrorModal from '@modules/app/components/GlobalErrorModal';

import SpeedReports from './SpeedReports';
import TabletuneRouter from './TabletuneRouter';

function App(): React.JSX.Element {
    return (
        <>
            <SpeedReports />
            <TabletuneRouter />
            <AppUpdateNotification />
            <GlobalErrorModal />
        </>
    );
}

export default App;
