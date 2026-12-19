import {createSlice, type PayloadAction} from '@reduxjs/toolkit';

export type EventTab = 'active' | 'upcoming' | 'past';

export interface EventsState {
    activeTab: EventTab;
}

const initialState: EventsState = {activeTab: 'active'};

const EventsSlice = createSlice({
    name: 'events',
    initialState,
    reducers: {
        setEventTab(state: EventsState, action: PayloadAction<EventTab>) {
            state.activeTab = action.payload;
        },
    },
});

export const {setEventTab} = EventsSlice.actions;
export default EventsSlice.reducer;
