import {createSlice, type PayloadAction} from '@reduxjs/toolkit';

export type ReservationTab = 'upcoming' | 'checked_in' | 'waiting' | 'history';
/** The two halves of a venue's day: its normal service and its event. */
export type OperationsTab = 'day' | 'event';

export interface OperationsChoice {
    /** The moment the choice belongs to; it ends when the clock moves on (see `useOperationsTab`). */
    phase: string;
    tab: OperationsTab;
}

export interface ReservationsState {
    activeTab: ReservationTab;
    operationsTab: OperationsChoice | null;
}

const initialState: ReservationsState = {
    activeTab: 'upcoming',
    operationsTab: null,
};

const ReservationsSlice = createSlice({
    name: 'reservations',
    initialState,
    reducers: {
        setReservationTab(state: ReservationsState, action: PayloadAction<ReservationTab>) {
            state.activeTab = action.payload;
        },
        setOperationsTab(state: ReservationsState, action: PayloadAction<OperationsChoice>) {
            state.operationsTab = action.payload;
        },
    },
});

export const {setReservationTab, setOperationsTab} = ReservationsSlice.actions;
export default ReservationsSlice.reducer;
