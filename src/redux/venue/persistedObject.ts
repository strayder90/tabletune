import type {PersistConfig} from 'redux-persist';
import storage from 'redux-persist/es/storage';

import {VenueState} from '@redux/venue/types';

const venuePersistConfig: PersistConfig<VenueState> = {
    key: 'venue',
    storage,
    whitelist: ['selectedVenueId', 'hasVenues', 'completedSteps'],
};

export default venuePersistConfig;
