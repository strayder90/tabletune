import {useRoutes} from 'react-router-dom';

import {RoutesConfig} from '@modules/routes';

function TabletuneRouter(): ReturnType<typeof useRoutes> {
    return useRoutes(RoutesConfig);
}


export default TabletuneRouter;
