import type {PersistConfig} from 'redux-persist';
import storage from 'redux-persist/es/storage';

import type {AuthenticationState} from '@redux/authentication/types.ts';

const authenticationPersistConfig: PersistConfig<AuthenticationState> = {
    key: 'authentication',
    storage,
    whitelist: ['user', 'isAuthenticated', 'authInitialized'],
};

export default authenticationPersistConfig;
