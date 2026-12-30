import {matchRoutes} from 'react-router-dom';

import {useSpeedReports} from '@/hooks/useSpeedReports';
import {RoutesConfig} from '@modules/routes';

/** The pattern and not the address, or every venue and every guest would have a line of its own in the report. */
function findPage(pathname: string): string | undefined {
    const path = matchRoutes(RoutesConfig, pathname)?.findLast(({route}) => route.path)?.route.path;

    return path && '/' + path.replace(/^\//, '');
}

/** Stands before the pages, so that it notices a new address before they are drawn. Shows nothing. */
function SpeedReports(): null {
    useSpeedReports(findPage);

    return null;
}

export default SpeedReports;
