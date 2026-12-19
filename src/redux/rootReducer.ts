import {combineReducers, type Reducer} from '@reduxjs/toolkit';
import {persistReducer} from 'redux-persist';

import AuthenticationReducer from '@redux/authentication/AuthenticationSlice';
import authenticationPersistConfig from '@redux/authentication/persistedObject';
import VenueReducer from '@redux/venue/VenueSlice';
import venuePersistConfig from '@redux/venue/persistedObject';
import ReservationsReducer from '@redux/reservations/ReservationsSlice';
import EventsReducer from '@redux/events/EventsSlice';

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
    reservations: ReservationsReducer,
    events: EventsReducer,
});

export default rootReducer;
