import {combineReducers, type Reducer} from '@reduxjs/toolkit';
import {persistReducer} from 'redux-persist';

import AuthenticationReducer from '@redux/authentication/AuthenticationSlice';
import authenticationPersistConfig from '@redux/authentication/persistedObject';
import VenueReducer, {venuePersistConfig} from '@redux/venue/VenueSlice';

const persistedAuthenticationReducer = persistReducer(
    authenticationPersistConfig,
    AuthenticationReducer
);

const persistedVenueReducer = persistReducer(
    venuePersistConfig,
    VenueReducer
);

// Combine reducers with explicit typing
const rootReducer: Reducer = combineReducers({
    authentication: persistedAuthenticationReducer,
    venue: persistedVenueReducer,
});

export default rootReducer;
