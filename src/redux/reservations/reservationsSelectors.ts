import type {RootState} from '@redux/store';
import type {OperationsChoice, ReservationTab} from '@redux/reservations/ReservationsSlice';

export const selectReservationTab = (state: RootState): ReservationTab => state.reservations.activeTab;

export const selectOperationsTab = (state: RootState): OperationsChoice | null => state.reservations.operationsTab;
