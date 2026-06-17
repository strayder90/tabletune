import {createSlice, type PayloadAction} from '@reduxjs/toolkit';
import type {PersistConfig} from 'redux-persist';
import storage from 'redux-persist/es/storage';

export interface VenueState {
    selectedVenueId: string | null;
}

const initialState: VenueState = {
    selectedVenueId: null,
};

export const venuePersistConfig: PersistConfig<VenueState> = {
    key: 'venue',
    storage,
    whitelist: ['selectedVenueId'],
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
    },
});

export const {selectVenue, clearVenue} = VenueSlice.actions;
export default VenueSlice.reducer;
