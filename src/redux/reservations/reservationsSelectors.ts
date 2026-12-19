import type {RootState} from '@redux/store';
import type {ReservationTab} from '@redux/reservations/ReservationsSlice';

export const selectReservationTab = (state: RootState): ReservationTab => state.reservations.activeTab;
