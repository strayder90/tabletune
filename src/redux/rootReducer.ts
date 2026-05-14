import {combineReducers, type Reducer} from '@reduxjs/toolkit';
import {persistReducer} from 'redux-persist';

import AuthenticationReducer from '@redux/authentication/AuthenticationSlice';
import authenticationPersistConfig from '@redux/authentication/persistedObject';

const persistedAuthenticationReducer = persistReducer(
    authenticationPersistConfig,
    AuthenticationReducer
);

// Combine reducers with explicit typing
const rootReducer: Reducer = combineReducers({
    authentication: persistedAuthenticationReducer,
});

export default rootReducer;
