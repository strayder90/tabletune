import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import {preloadable} from '@utils/preloadable';

const NavigationDrawer = preloadable(() => import('@modules/dashboard/components/NavigationDrawer'),
    <LoadingSpinner label='Loading navigation' />);

export default NavigationDrawer;
