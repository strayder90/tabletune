import type {Location, NavigateFunction} from 'react-router-dom';

interface ReservationListLocation {
    pathname: string;
    search: string;
    hash: string;
    state: unknown;
}

export function openEventReservationFloor(
    navigate: NavigateFunction, location: Location, eventId: string, floorMapId: string, tableId: string
): void {
    const list = (location.state as {reservationListLocation?: ReservationListLocation} | null)?.reservationListLocation;
    const floor = `/operations/reservations/${eventId}/floors/${floorMapId}/tables/${tableId}/edit`;

    if (list?.pathname === '/operations/reservations') {
        navigate(floor, {replace: true});

        return;
    }

    // A directly opened detail route has no known list entry behind it.
    navigate(`/operations/reservations${location.search}`, {replace: true});
    navigate(floor);
}
