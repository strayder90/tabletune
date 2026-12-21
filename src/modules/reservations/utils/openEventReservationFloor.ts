import type {Location, NavigateFunction} from 'react-router-dom';

interface ReservationListLocation {
    pathname: string;
    search: string;
    hash: string;
    state: unknown;
}

export function openReservationFloorFromDetails(
    navigate: NavigateFunction, location: Location, floor: string, state: Record<string, unknown> = {}
): void {
    const list = (location.state as {reservationListLocation?: ReservationListLocation} | null)?.reservationListLocation;

    if (list?.pathname === '/operations/reservations') {
        navigate(floor, {replace: true, state});

        return;
    }

    // A directly opened detail route has no known list entry behind it.
    navigate(`/operations/reservations${location.search}`, {replace: true});
    navigate(floor, {state: {...state, replacedPreviousPage: true}});
}

export function openEventReservationFloor(
    navigate: NavigateFunction, location: Location, eventId: string, floorMapId: string, tableId: string
): void {
    const floor = `/operations/reservations/${eventId}/floors/${floorMapId}/tables/${tableId}/edit`;

    openReservationFloorFromDetails(navigate, location, floor);
}
