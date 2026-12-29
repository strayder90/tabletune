import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import {preloadable} from '@utils/preloadable';

// Keep drawing and search controls out of the initial page and out of roles without floor access.
const FloorPreview = preloadable(() => import('@modules/dashboard/components/EventFloorPreview'),
    <LoadingSpinner inline label='Loading floor preview' />);

export default FloorPreview;
