import React, {useCallback, useEffect, useState} from 'react';
import {useLocation, useNavigate, useParams} from 'react-router-dom';
import {
    Container,
    useMediaQuery,
    useTheme,
} from '@mui/material';

import PageLoadError from '@modules/app/components/PageLoadError';
import FloorPlanNotice from '@modules/floorEditor/components/FloorPlanNotice';
import FloorPlanPageShell from '@modules/floorEditor/components/FloorPlanPageShell';
import FloorPlanPageHeader from '@modules/floorEditor/components/FloorPlanPageHeader';
import AssignTableConfirmation from '@modules/reservations/components/AssignTableConfirmation';
import {useReservation, useReservationsByEvent, useUpdateReservation} from '@/hooks/reservations.hooks';
import {useEvent} from '@/hooks/events.hooks';
import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useEventFloorMap} from '@/hooks/eventFloorMaps.hooks';
import {useEventZoneLayout} from '@modules/floorEditor/hooks/useEventZoneLayout';
import {useFloorMap} from '@/hooks/floorMaps.hooks';
import {useTablesByFloorMap} from '@/hooks/tables.hooks';
import {useDayToDayHolds, useHeldReservations} from '@/hooks/useTableHolds';
import {joinQueries} from '@/utils/react-query/joinQueries';
import {useTableStatusMap} from '@/hooks/useTableStatusMap';
import {describeDayToDayHold, getBookingArrival} from '@/utils/operations';
import {useGuest} from '@/hooks/guests.hooks';
import ReservationMapPanel from '@modules/floorEditor/components/ReservationMapPanel';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {useFloorMapViewport} from '@modules/floorEditor/hooks/useFloorMapViewport';
import {ACTIVE_RESERVATION_STATUSES} from '@/services/reservation-availability';
import {FloorLevelSwitch} from '@/components/FloorLevelSwitch';
import {toAppError, toShownError} from '@utils/errors/appError';
import type {ShownError} from '@utils/errors/types';
import ErrorBanner from '@modules/app/components/ErrorBanner';

function AssignTablePage(): React.JSX.Element {
    const navigate = useNavigate();
    const scheduleDate = (useLocation().state as {fromScheduleDate?: string} | null)?.fromScheduleDate;
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const {toggleDrawer} = useDrawer();
    const {reservationId} = useParams<{reservationId: string}>();


    // Ensure venue is selected (required by DashboardGuard)
    const activeVenue = useActiveVenue();

    // ── Data fetching ──
    const {data: reservation, isLoading: reservationLoading, isError: reservationError, error: reservationFailure} = useReservation(reservationId);
    const eventId = reservation?.eventId;

    const {data: event, isLoading: eventLoading} = useEvent(eventId);
    const floorMapSnapshotId = event?.floorMapSnapshotId;

    const {data: eventFloorMap, isLoading: snapshotLoading} = useEventFloorMap(floorMapSnapshotId);
    const floorMapId = eventFloorMap?.originalFloorMapId ?? floorMapSnapshotId;

    const organizationId = event?.organizationId ?? activeVenue?.organizationId ?? '';
    const venueId = event?.venueId ?? activeVenue?.id ?? '';

    const {data: liveTables, isLoading: tablesLoading} = useTablesByFloorMap(venueId, floorMapId);
    const {data: floorMapData, isLoading: floorMapDataLoading} = useFloorMap(floorMapId);
    const {tables, canvasProps, hasSecondLevel, level, setLevel} = useEventZoneLayout(
        eventFloorMap?.canvasData, venueId, floorMapId, floorMapData, liveTables, reservation?.tableId);

    const eventReservations = useReservationsByEvent(eventId, organizationId);
    const existingReservations = useHeldReservations(event, eventReservations.data);
    // Only guests who are still there when these come are in the way.
    const arrival = reservation && event ? getBookingArrival(reservation, activeVenue, event) : undefined;
    const dayToDay = useDayToDayHolds(event, arrival);
    const dayToDayHolds = dayToDay.bookings;
    const bookings = joinQueries([eventReservations, dayToDay]);
    const tableStatusOverride = useTableStatusMap(existingReservations, dayToDayHolds);

    const {data: guestProfile} = useGuest(reservation?.guestId);

    const updateReservation = useUpdateReservation();

    const {roomWidth, roomHeight, gridStep} = canvasProps;

    const isLoading = reservationLoading || eventLoading || snapshotLoading || tablesLoading || bookings.isLoading;
    const hasFloorMap = Boolean(floorMapSnapshotId);

    // ── Floor canvas state ──
    const {viewport, containerSize, fitToScreen, rotate} = useFloorMapViewport(roomWidth, roomHeight, floorMapId, level);

    // ── Confirmation dialog state ──
    const [selectedAssignTable, setSelectedAssignTable] = useState<{id: string; label: string} | null>(null);
    const [snackbarMessage, setSnackbarMessage] = useState<string | null>(null);
    const [assignError, setAssignError] = useState<ShownError | null>(null);

    const handleTableClick = useCallback(
        (tableId: string) => {
            const tableLabel = tables?.find(t => t.id === tableId)?.label ?? tableId;
            const status = tableStatusOverride[tableId];

            setSnackbarMessage(null);
            setAssignError(null);

            if (status) {
                const isOwnTable = existingReservations.some((item) => item.id === reservationId && item.tableId === tableId);
                const hasOtherBooking = existingReservations.some((item) => item.id !== reservationId && item.tableId === tableId &&
                    ACTIVE_RESERVATION_STATUSES.includes(item.status));

                if (isOwnTable && !hasOtherBooking) {
                    setSnackbarMessage('Table already has this reservation assigned.');

                    return;
                }

                const dayToDayHold = hasOtherBooking ? undefined : dayToDayHolds.find((item) => item.tableId === tableId);

                if (dayToDayHold) {
                    setSnackbarMessage(describeDayToDayHold(tableLabel, dayToDayHold, {timeZone: activeVenue.timeZone}));

                    return;
                }
                // Reserved or occupied — show snackbar
                const statusLabel = status === 'reserved' ? 'reserved' : 'occupied';
                setSnackbarMessage(`Table ${tableLabel} is currently ${statusLabel}`);
            } else {
                // Free — open confirmation
                setSelectedAssignTable({id: tableId, label: tableLabel});
            }
        },
        [tables, tableStatusOverride, existingReservations, reservationId, dayToDayHolds, activeVenue.timeZone]
    );

    const handleConfirmAssign = useCallback(async () => {
        if (!selectedAssignTable || !reservationId) return;

        try {
            await updateReservation.mutateAsync({
                reservationId,
                data: {
                    tableId: selectedAssignTable.id,
                    status: 'confirmed',
                },
            });
            setSelectedAssignTable(null);

            if (scheduleDate) navigate('/operations/schedule', {state: {restaurantScheduleDate: scheduleDate, assignmentSuccess: true}});
            else navigate('/operations/reservations');
        } catch (error) {
            setAssignError(toShownError(error, 'assign-table'));
            setSelectedAssignTable(null);
        }
    }, [selectedAssignTable, reservationId, updateReservation, navigate, scheduleDate]);

    const handleBack = useCallback(() => {
        if (scheduleDate) navigate('/operations/schedule', {state: {restaurantScheduleDate: scheduleDate}});
        else navigate('/operations/reservations');
    }, [navigate, scheduleDate]);

    const guestName = guestProfile
        ? `${guestProfile.firstName} ${guestProfile.lastName}`
        : reservation ? `Reservation #${reservation.id.slice(0, 8)}` : 'this reservation';

    // Auto-dismiss snackbar on mobile after 3s
    useEffect(() => {
        if (!isMobile || !snackbarMessage) return;
        const timer = setTimeout(() => setSnackbarMessage(null), 3000);

        return () => clearTimeout(timer);
    }, [isMobile, snackbarMessage]);

    // ── Error state ──
    if (reservationError && !reservationLoading) {
        return (
            <PageLoadError
                error={toAppError(reservationFailure, 'load-reservations')}
                actionLabel={scheduleDate ? 'Back to Scheduler' : 'Back to Reservations'}
                onAction={handleBack}
            />
        );
    }

    // A floor without all bookings would show taken tables as free.
    if (bookings.isError) {
        return (
            <PageLoadError
                error={toAppError(bookings.error, 'load-availability')}
                onAction={bookings.refetch}
            />
        );
    }

    return (
        <FloorPlanPageShell>
                {/* ── Fixed header ── */}
                <FloorPlanPageHeader
                    title={event?.name || 'Assign Table'}
                    description='Select a free table to assign this reservation.'
                    onBack={handleBack}
                    onRotate={rotate} onRecenter={fitToScreen}
                    onOpenMenu={toggleDrawer}
                    dividerSpacing={3}
                    actions={hasSecondLevel && <FloorLevelSwitch level={level} onChange={setLevel}/>}
                />

                {assignError && (
                    <Container maxWidth='lg' sx={{pt: 1, pb: 1.5, flexShrink: 0}}>
                        <ErrorBanner error={assignError} onClose={() => setAssignError(null)} />
                    </Container>
                )}

                {/* ── Floor canvas ── */}
                <ReservationMapPanel
                        loading={isLoading || floorMapDataLoading}
                        hasFloorMap={hasFloorMap}
                        notice={isMobile ? snackbarMessage : null}
                        containerSize={containerSize}
                        viewport={{...viewport, gridStep}}
                        eventId={eventId ?? ''}
                        floorMapId={floorMapId}
                        {...canvasProps}
                        venueId={venueId}
                        selectedTableId={undefined}
                        visibleTableIds={undefined}
                        onTableClick={handleTableClick}
                        onCanvasClick={() => setSnackbarMessage(null)}
                        tableStatusOverride={tableStatusOverride}
                    />


            {/* ── Assign confirmation dialog ── */}
            <AssignTableConfirmation table={selectedAssignTable} guestName={guestName} pending={updateReservation.isPending}
                onCancel={() => setSelectedAssignTable(null)} onConfirm={() => { void handleConfirmAssign(); }} />

            {/* ── Desktop snackbar ── */}
            {!isMobile && <FloorPlanNotice message={snackbarMessage} onClose={() => setSnackbarMessage(null)} />}
        </FloorPlanPageShell>
    );
}

export default AssignTablePage;
