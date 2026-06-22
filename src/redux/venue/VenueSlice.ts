import {createSlice, type PayloadAction} from '@reduxjs/toolkit';
import type {PersistConfig} from 'redux-persist';
import storage from 'redux-persist/es/storage';

export interface VenueState {
    selectedVenueId: string | null;
    /** Persisted flag: null=never loaded, true=has venues, false=no venues */
    hasVenues: boolean | null;
    /** Which onboarding steps (1-4) have been completed */
    completedSteps: number[];
}

const initialState: VenueState = {
    selectedVenueId: null,
    hasVenues: null,
    completedSteps: [],
};

export const venuePersistConfig: PersistConfig<VenueState> = {
    key: 'venue',
    storage,
    whitelist: ['selectedVenueId', 'hasVenues', 'completedSteps'],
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
            if (action.payload === true && state.completedSteps.length === 0) {
                // Auto-complete all steps for existing venue owners (migration)
                state.completedSteps = [1, 2, 3, 4];
            } else if (action.payload === false && state.completedSteps.length > 0) {
                // All venues removed (e.g., via Firebase UI) — reset onboarding
                state.completedSteps = [];
            }
        },
        completeStep(state: VenueState, action: PayloadAction<number>) {
            const step = action.payload;
            if (!state.completedSteps.includes(step)) {
                state.completedSteps.push(step);
            }
        },
        setCompletedSteps(state: VenueState, action: PayloadAction<number[]>) {
            state.completedSteps = action.payload;
        },
    },
});

export const {selectVenue, clearVenue, setHasVenues, completeStep, setCompletedSteps} = VenueSlice.actions;
export default VenueSlice.reducer;
