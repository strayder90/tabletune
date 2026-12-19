import {createSlice, type PayloadAction} from '@reduxjs/toolkit';

export type ReservationTab = 'upcoming' | 'checked_in' | 'waiting' | 'history';

export interface ReservationsState {
    activeTab: ReservationTab;
}

const initialState: ReservationsState = {
    activeTab: 'upcoming',
};

const ReservationsSlice = createSlice({
    name: 'reservations',
    initialState,
    reducers: {
        setReservationTab(state: ReservationsState, action: PayloadAction<ReservationTab>) {
            state.activeTab = action.payload;
        },
    },
});

export const {setReservationTab} = ReservationsSlice.actions;
export default ReservationsSlice.reducer;
