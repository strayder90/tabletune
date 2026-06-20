import {createSlice, type PayloadAction} from '@reduxjs/toolkit';
import type {PersistConfig} from 'redux-persist';
import storage from 'redux-persist/es/storage';

export interface VenueState {
    selectedVenueId: string | null;
    /** Persisted flag: null=never loaded, true=has venues, false=no venues */
    hasVenues: boolean | null;
}

const initialState: VenueState = {
    selectedVenueId: null,
    hasVenues: null,
};

export const venuePersistConfig: PersistConfig<VenueState> = {
    key: 'venue',
    storage,
    whitelist: ['selectedVenueId', 'hasVenues'],
};

const VenueSlice = createSlice({
    name: 'venue',
    initialState,
    reducers: {
        selectVenue(state: VenueState, action: PayloadAction<string>) {
            state.selectedVenueId = action.payload;
        },
        clearVenue(state: VenueState) {
            state.selectedVenueId = null;
        },
        setHasVenues(state: VenueState, action: PayloadAction<boolean>) {
            state.hasVenues = action.payload;
        },
    },
});

export const {selectVenue, clearVenue, setHasVenues} = VenueSlice.actions;
export default VenueSlice.reducer;
