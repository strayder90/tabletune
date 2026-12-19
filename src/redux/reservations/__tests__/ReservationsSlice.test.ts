import {describe, expect, test} from 'vitest';
import {configureStore} from '@reduxjs/toolkit';

import reservationsReducer, {setReservationTab} from '@redux/reservations/ReservationsSlice';
import {selectReservationTab} from '@redux/reservations/reservationsSelectors';

describe('reservations slice', () => {
    test('defaults to Pending and stores the selected status card', () => {
        const store = configureStore({reducer: {reservations: reservationsReducer}});

        expect(selectReservationTab(store.getState())).toBe('upcoming');
        store.dispatch(setReservationTab('waiting'));
        expect(selectReservationTab(store.getState())).toBe('waiting');
        store.dispatch(setReservationTab('checked_in'));
        expect(selectReservationTab(store.getState())).toBe('checked_in');
    });
});
