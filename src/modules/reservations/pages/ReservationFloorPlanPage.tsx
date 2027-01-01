import React, {useCallback, useEffect, useState} from 'react';
import {useNavigate, useParams} from 'react-router-dom';
import {
    useMediaQuery,
    useTheme,
} from '@mui/material';

import PageLoadError from '@modules/app/components/PageLoadError';
import FloorPlanNotice from '@modules/floorEditor/components/FloorPlanNotice';
import FloorPlanPageShell from '@modules/floorEditor/components/FloorPlanPageShell';
import FloorPlanPageHeader from '@modules/floorEditor/components/FloorPlanPageHeader';
import CheckInReservationConfirmation from '@modules/reservations/components/CheckInReservationConfirmation';
import {useEvent} from '@/hooks/events.hooks';
import {useEventFloorMap} from '@/hooks/eventFloorMaps.hooks';
import {resolveEventFloor} from '@modules/floorEditor/utils/eventZoneSnapshot';
import {useEventZoneLayout} from '@modules/floorEditor/hooks/useEventZoneLayout';
import {useFloorMap} from '@/hooks/floorMaps.hooks';
import {useGuest} from '@/hooks/guests.hooks';
import {useReservationsByEvent, useUpdateReservation} from '@/hooks/reservations.hooks';
import {ACTIVE_RESERVATION_STATUSES} from '@/services/reservation-availability';
import {useTablesByFloorMap} from '@/hooks/tables.hooks';
import {useDayToDayHolds, useHeldReservations} from '@/hooks/useTableHolds';
import {joinQueries} from '@/utils/react-query/joinQueries';
import {useTableStatusMap} from '@/hooks/useTableStatusMap';
import ReservationMapPanel from '@modules/floorEditor/components/ReservationMapPanel';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {useFloorMapViewport} from '@modules/floorEditor/hooks/useFloorMapViewport';
import {FloorLevelSwitch} from '@/components/FloorLevelSwitch';
import {toAppError, toShownError} from '@utils/errors/appError';

function ReservationFloorPlanPage(): React.JSX.Element {
    const navigate = useNavigate();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const {toggleDrawer} = useDrawer();
    const {eventId, floorId, tableId} = useParams<{eventId: string; floorId: string; tableId?: string}>();
    const highlightTableId = tableId;


    // ── Data fetching ──
    const {data: event, isLoading: eventLoading, isError: eventError, error: eventFailure} = useEvent(eventId);
    const floorMapSnapshotId = event?.floorMapSnapshotId;

    const organizationId = event?.organizationId ?? '';
    const venueId = event?.venueId ?? '';

    const {data: eventFloorMap, isLoading: floorMapLoading} = useEventFloorMap(floorMapSnapshotId);
    const {floorMapId, canvasData} = resolveEventFloor({floorId, snapshotId: floorMapSnapshotId, snapshot: eventFloorMap});

    const {data: liveTables, isLoading: tablesLoading} = useTablesByFloorMap(venueId, floorMapId);
    const eventReservations = useReservationsByEvent(eventId, organizationId);
    const reservations = eventReservations.data;
    const {data: floorMapData, isLoading: floorMapDataLoading} = useFloorMap(floorMapId);
    const {tables, canvasProps, hasSecondLevel, level, setLevel} = useEventZoneLayout(
        canvasData, venueId, floorMapId, floorMapData, liveTables, highlightTableId);

    const dayToDay = useDayToDayHolds(event);
    const dayToDayHolds = dayToDay.bookings;
    const bookings = joinQueries([eventReservations, dayToDay]);
    const heldReservations = useHeldReservations(event, reservations);
    const tableStatusOverride = useTableStatusMap(heldReservations, dayToDayHolds);
    const {roomWidth, roomHeight, gridStep} = canvasProps;

    // Guests who come too late have lost their table on the map, but can still be checked in here.
    const findReservation = useCallback(
        (id: string) => [...heldReservations, ...(reservations ?? [])]
            .find((item) => item.tableId === id && ACTIVE_RESERVATION_STATUSES.includes(item.status)),
        [heldReservations, reservations]
    );

    // ── Disable table clicks when viewing checked-in reservation ──
    const isCheckedInView = Boolean(highlightTableId) && findReservation(highlightTableId!)?.status === 'checked_in';

    // ── UI state ──
    const [tableSelection, setTableSelection] = useState({selected: highlightTableId, card: highlightTableId});

    useEffect(() => {
        setTableSelection({selected: highlightTableId, card: highlightTableId});
    }, [highlightTableId]);

    const isLoading = eventLoading || floorMapLoading || tablesLoading || bookings.isLoading;
    const hasFloorMap = Boolean(floorMapSnapshotId);

    // ── Floor canvas state ──
    const {viewport, containerSize, fitToScreen, rotate} = useFloorMapViewport(roomWidth, roomHeight, floorMapId, level);

    // ── Check-in dialog state ──
    const [checkInTarget, setCheckInTarget] = useState<{
        id: string;
        label: string;
        reservationId: string;
        guestId: string;
    } | null>(null);

    const [snackbarMessage, setSnackbarMessage] = useState<string | null>(null);

    useEffect(() => {
        if (!snackbarMessage) return;
        const timer = setTimeout(() => setSnackbarMessage(null), 3000);

        return () => clearTimeout(timer);
    }, [snackbarMessage]);

    const {data: checkInGuest} = useGuest(checkInTarget?.guestId);
    const checkInMutation = useUpdateReservation();
    const guestName = checkInGuest ? `${checkInGuest.firstName} ${checkInGuest.lastName}` : '...';

    const handleTableClick = useCallback(
        (tableId: string) => {
            if (isCheckedInView) return; // Read-only — no interactions

            setTableSelection((prev) => ({...prev, selected: prev.selected === tableId ? undefined : tableId}));
            setCheckInTarget(null);
            setSnackbarMessage(null);

            const tableLabel = tables?.find(t => t.id === tableId)?.label ?? tableId;
            const existing = findReservation(tableId);

            if (existing) {
                if (tableId === highlightTableId) {
                    // User's own reservation table
                    if (existing.status === 'checked_in' || existing.status === 'arrived') {
                        setSnackbarMessage('Table has checked in reservation.');
                    } else {
                        setCheckInTarget({
                            id: tableId,
                            label: tableLabel,
                            reservationId: existing.id,
                            guestId: existing.guestId,
                        });
                    }
                } else {
                    setSnackbarMessage('Table has a different reservation assigned.');
                }
            } else {
                setSnackbarMessage('Please check in reservation to already assigned table.');
            }
        },
        [tables, findReservation, highlightTableId, isCheckedInView]
    );

    const handleCheckInConfirm = useCallback(() => {
        if (!checkInTarget) return;
        checkInMutation.mutate(
            {reservationId: checkInTarget.reservationId, data: {status: 'checked_in'}},
            {onSuccess: () => setCheckInTarget(null)}
        );
    }, [checkInTarget, checkInMutation]);

    const handleCanvasClick = useCallback(() => {
        setTableSelection((prev) => ({...prev, selected: prev.card}));
    }, []);

    const handleBack = useCallback(() => navigate('/operations/reservations'), [navigate]);

    // ── Render: Error state ──
    if (eventError && !eventLoading) {
        return (
            <PageLoadError
                error={toAppError(eventFailure, 'load-event')}
                actionLabel='Back to Reservations'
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
                    title={event?.name || 'Tables Management'}
                    description='View, manage and organize all your tables.'
                    onBack={handleBack}
                    onRotate={rotate} onRecenter={fitToScreen}
                    onOpenMenu={toggleDrawer}
                    dividerSpacing={1.25}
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
                        selectedTableId={tableSelection.selected}
                        highlightedTableId={tableSelection.card}
                        visibleTableIds={undefined}
                        onTableClick={handleTableClick}
                        onCanvasClick={handleCanvasClick}
                        tableStatusOverride={tableStatusOverride}
                    />
                    {/* Check-in dialog */}
                    <CheckInReservationConfirmation open={!!checkInTarget} guestName={guestName} tableLabel={checkInTarget?.label ?? ''}
                        pending={checkInMutation.isPending} error={toShownError(checkInMutation.error, 'check-in')}
                        onCancel={() => { checkInMutation.reset(); setCheckInTarget(null); }} onConfirm={handleCheckInConfirm} />

                    {/* ── Desktop snackbar ── */}
                    {!isMobile && <FloorPlanNotice message={snackbarMessage} onClose={() => setSnackbarMessage(null)} />}
        </FloorPlanPageShell>
    );
}

export default ReservationFloorPlanPage;
