import {Skeleton} from '@mui/material';

import {preloadable} from '@utils/preloadable';

/** The numbers above it must not wait for the charts. */
const CustomerActivityChart = preloadable(() => import('@modules/administration/components/CustomerActivityChart'),
    <Skeleton variant='rounded' sx={{position: 'absolute', inset: 0, height: 'auto', borderRadius: '12px'}} />);

export default CustomerActivityChart;
