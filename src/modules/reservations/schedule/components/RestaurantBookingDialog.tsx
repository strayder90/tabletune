import {Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle} from '@mui/material';

import AppBanner from '@modules/app/components/AppBanner';
import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useVenue} from '@/hooks/venues.hooks';
import {useActiveFloorMap} from '@/hooks/floorMaps.hooks';
import {useTablesByVenue} from '@/hooks/tables.hooks';
import {useGuestProfiles} from '@/hooks/guests.hooks';
import {useHasAppeared} from '@/hooks/useHasAppeared';
import {useUser, useUsersByOrganization} from '@/hooks/users.hooks';
import {useAppSelector} from '@redux/hooks';
import {selectAuthInitialized, selectUser} from '@redux/authentication/authenticationSelectors';
import {getEventNight} from '@/utils/operations';
import {getCurrentWorkDate, getServiceDayWindow, resolveVenueTimeZone} from '@/utils/venue-time';
import type {TimeSpan} from '@/services/reservation-availability';
import type {Event, ReservationStatus, ServiceReservation} from '@/types/firestore';
import {defaultBookingStart} from '@modules/reservations/schedule/utils/bookingTimes';
import {toLoadError} from '@utils/errors/appError';
import ErrorBanner from '@modules/app/components/ErrorBanner';
import {joinQueries} from '@/utils/react-query/joinQueries';

import ScheduleReservationEditor from './ScheduleReservationEditor';

interface RestaurantBookingDialogProps {
    reservation?: ServiceReservation;
    tableId?: string;
    floorId?: string;
    serviceDate?: string;
    onClose: () => void;
    onSaved?: (status: ReservationStatus) => void;
    onSavingChange?: (isSaving: boolean) => void;
    canDelete?: boolean;
    /** Something to know about the table before booking it. */
    hint?: string;
    /** When the table is already taken; a new booking goes in between. */
    takenTimes?: TimeSpan[];
    /** Event on this floor whose guests can be given the table too. */
    seatableEvent?: Event | null;
}

/** Shared entry point for restaurant bookings from the floor and reservation list. */
function RestaurantBookingDialog({reservation, tableId, floorId, serviceDate, onClose, onSaved, onSavingChange, canDelete, hint, takenTimes, seatableEvent}: RestaurantBookingDialogProps) {
    const active = useActiveVenue();
    const venue = useVenue(active.id);
    const floor = useActiveFloorMap(active.id, active.organizationId);
    const tables = useTablesByVenue(active.id);
    const guests = useGuestProfiles(active.organizationId, reservation && [reservation]);
    // Only the lower part names the team. Asked for at once, its answer would draw the form again while it opens.
    const users = useUsersByOrganization(useHasAppeared() ? active.organizationId : null);
    const owner = useUser(active.ownerId);
    const user = useAppSelector(selectUser);
    const authInitialized = useAppSelector(selectAuthInitialized);
    const operator = useUser(user?.uid);
    const failed = venue.isError || (!floorId && floor.isError) || tables.isError || guests.isError ||
        (!active.id && (active.venuesError || operator.isError));
    const loading = !authInitialized || active.isLoading ||
        (!active.id && !active.venuesResolved && !active.venuesError && !operator.isError && Boolean(user?.uid)) ||
        venue.isLoading || (!floorId && floor.isLoading) || tables.isLoading || guests.isLoading || guests.isPlaceholderData;

    if (!authInitialized || (loading && !failed)) {
        return (
            <Box role='status' sx={{position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
                zIndex: (theme) => theme.zIndex.modal, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1}}>
                <CircularProgress aria-label='Loading reservation' />
                <Button onClick={onClose}>Cancel</Button>
            </Box>
        );
    }

    if (failed || !active.id || !active.organizationId || !user?.uid || !venue.data) {
        const failure = toLoadError(venue.error, 'load-venues') ?? toLoadError(guests.error, 'load-guests') ??
            toLoadError(tables.error ?? (floorId ? null : floor.error), 'load-tables') ??
            (active.id ? null : toLoadError(active.venuesFailure, 'load-venues') ?? toLoadError(operator.error, 'load-account'));

        return (
            <Dialog open onClose={onClose} fullWidth maxWidth='xs'>
                <DialogTitle>Unable to open reservation</DialogTitle>
                <DialogContent>
                    {failure ? (
                        <ErrorBanner error={failure} action={{label: 'Retry', onClick: () => {
                            joinQueries([venue, floor, tables, guests, operator]).refetch();

                            if (active.venuesError) active.refetchVenues();
                        }}} />
                    ) : <AppBanner severity='error'>{user?.uid ? 'Select an available venue first.' : 'Sign in to create a reservation.'}</AppBanner>}
                </DialogContent>
                <DialogActions><Button onClick={onClose}>Close</Button></DialogActions>
            </Dialog>
        );
    }

    const {timeZone: zone} = resolveVenueTimeZone(venue.data.timeZone);
    const date = reservation?.serviceDate ?? serviceDate ?? getCurrentWorkDate(venue.data, Date.now());
    let serviceWindow: ReturnType<typeof getServiceDayWindow> = null;

    try {
        serviceWindow = getServiceDayWindow({...venue.data, timeZone: zone}, date);
    } catch { /* Fall back to noon when opening hours cross an invalid local time. */ }
    const defaultStart = defaultBookingStart(serviceWindow, date, zone, Date.now());
    const operators = [...new Map([...(users.data ?? []), ...(owner.data ? [owner.data] : []), ...(operator.data ? [operator.data] : [])]
        .filter((person) => person.id === active.ownerId || person.id === user.uid || person.venueIds?.includes(active.id!))
        .map((person) => [person.id, {id: person.id, label: `${person.firstName} ${person.lastName}`.trim() || person.email}])).values()];
    const availableTables = (tables.data ?? []).filter((table) =>
        (table.floorMapId === (floorId ?? floor.data?.id)) || table.id === reservation?.tableId || table.id === tableId
    );

    return (
        <ScheduleReservationEditor reservation={reservation} initialTableId={tableId}
            bookingSource={tableId ? 'floor' : 'list'} canDelete={canDelete} hint={hint} takenTimes={takenTimes}
            seatableEvent={seatableEvent} seatableEventDate={seatableEvent ? getEventNight(seatableEvent, {...venue.data, timeZone: zone}) : undefined}
            organizationId={active.organizationId} venueId={active.id} userId={user.uid}
            serviceDate={date} timeZone={zone} serviceHours={venue.data.serviceHours} defaultTime={defaultStart ?? '12:00'}
            tables={availableTables} guests={guests.data ?? []} operators={operators} onClose={onClose} onSaved={onSaved} onSavingChange={onSavingChange} />
    );
}

export default RestaurantBookingDialog;
