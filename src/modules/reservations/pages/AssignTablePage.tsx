import React, {useCallback, useEffect, useState} from 'react';
import {useLocation, useNavigate, useParams} from 'react-router-dom';
import {
    useMediaQuery,
    useTheme,
} from '@mui/material';

import PageLoadError from '@modules/app/components/PageLoadError';
import FloorPlanNotice from '@modules/floorEditor/components/FloorPlanNotice';
import FloorPlanPageShell from '@modules/floorEditor/components/FloorPlanPageShell';
import {useMobileNavHandler} from '@modules/dashboard/hooks/useMobileNavHandler';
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
import {useTableStatusMap} from '@/hooks/useTableStatusMap';
import {FirestoreServiceError} from '@/services/errors';
import {describeDayToDayHold, getBookingArrival} from '@/utils/operations';
import {useGuest} from '@/hooks/guests.hooks';
import ReservationMapPanel from '@modules/floorEditor/components/ReservationMapPanel';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {useFloorMapViewport} from '@modules/floorEditor/hooks/useFloorMapViewport';
import {ACTIVE_RESERVATION_STATUSES} from '@/services/reservation-availability';
import {FloorLevelSwitch} from '@/components/FloorLevelSwitch';

function AssignTablePage(): React.JSX.Element {
    const navigate = useNavigate();
    const scheduleDate = (useLocation().state as {fromScheduleDate?: string} | null)?.fromScheduleDate;
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const {isDrawerOpen, toggleDrawer} = useDrawer();
    const {reservationId} = useParams<{reservationId: string}>();

    const handleMobileNavChange = useMobileNavHandler();

    // Ensure venue is selected (required by DashboardGuard)
    const activeVenue = useActiveVenue();

    // ── Data fetching ──
    const {data: reservation, isLoading: reservationLoading, isError: reservationError} = useReservation(reservationId);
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

    const {data: eventReservations} = useReservationsByEvent(eventId, organizationId);
    const existingReservations = useHeldReservations(event, eventReservations);
    // Only guests who are still there when these come are in the way.
    const arrival = reservation && event ? getBookingArrival(reservation, activeVenue, event) : undefined;
    const dayToDayHolds = useDayToDayHolds(event, arrival);
    const tableStatusOverride = useTableStatusMap(existingReservations, dayToDayHolds);

    const {data: guestProfile} = useGuest(reservation?.guestId);

    const updateReservation = useUpdateReservation();

    const {roomWidth, roomHeight, gridStep} = canvasProps;

    const isLoading = reservationLoading || eventLoading || snapshotLoading || tablesLoading;
    const hasFloorMap = Boolean(floorMapSnapshotId);

    // ── Floor canvas state ──
    const {viewport, containerSize, fitToScreen} = useFloorMapViewport(roomWidth, roomHeight);

    // ── Confirmation dialog state ──
    const [selectedAssignTable, setSelectedAssignTable] = useState<{id: string; label: string} | null>(null);
    const [snackbarMessage, setSnackbarMessage] = useState<string | null>(null);

    const handleTableClick = useCallback(
        (tableId: string) => {
            const tableLabel = tables?.find(t => t.id === tableId)?.label ?? tableId;
            const status = tableStatusOverride[tableId];

            setSnackbarMessage(null);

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
            const isTaken = error instanceof FirestoreServiceError && error.code === 'reservation/table-conflict';

            setSnackbarMessage(isTaken ? error.message : 'Failed to assign table. Please try again.');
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
                title='Reservation not found'
                description="This reservation may have been deleted or you don't have access."
                actionLabel={scheduleDate ? 'Back to Scheduler' : 'Back to Reservations'}
                onAction={handleBack}
                reserveNav={false}
                footer={isMobile && <MobileBottomNav value='reservations' isMenuActive={isDrawerOpen} onChange={handleMobileNavChange} />}
            />
        );
    }

    return (
        <FloorPlanPageShell footer={isMobile && <MobileBottomNav value='reservations' isMenuActive={isDrawerOpen} onChange={handleMobileNavChange} />}>
                {/* ── Fixed header ── */}
                <FloorPlanPageHeader
                    title={event?.name || 'Assign Table'}
                    description='Select a free table to assign this reservation.'
                    onBack={handleBack}
                    onRecenter={fitToScreen}
                    onOpenMenu={toggleDrawer}
                    dividerSpacing={3}
                    actions={hasSecondLevel && <FloorLevelSwitch level={level} onChange={setLevel}/>}
                />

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
