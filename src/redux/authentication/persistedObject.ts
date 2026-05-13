import type {PersistConfig} from 'redux-persist';
import storage from 'redux-persist/lib/storage';

import type {AuthenticationState} from '@redux/types';

const authenticationPersistConfig: PersistConfig<AuthenticationState> = {
    key: 'authentication',
    storage,
    whitelist: ['user', 'isAuthenticated', 'authInitialized'],
};

export default authenticationPersistConfig;
