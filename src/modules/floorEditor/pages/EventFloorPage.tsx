import React, {useMemo, useCallback, useEffect, useState} from 'react';
import {useLocation, useNavigate, useParams, useSearchParams} from 'react-router-dom';
import {Box, Button, Stack, Typography} from '@mui/material';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import MapOutlinedIcon from '@mui/icons-material/MapOutlined';

import {FloorLevelSwitch} from '@/components/FloorLevelSwitch';
import SearchInput from '@modules/app/components/SearchInput';
import {useCloseRouteDialog} from '@modules/app/components/RouteHistoryProvider';
import FloorPlanPageHeader from '@modules/floorEditor/components/FloorPlanPageHeader';
import {useEvent} from '@/hooks/events.hooks';
import {useBookingGuests} from '@/hooks/guests.hooks';
import {useEventFloorMap} from '@/hooks/eventFloorMaps.hooks';
import {useFloorMap} from '@/hooks/floorMaps.hooks';
import {useFreeTable, useReservationsByEvent, useUpdateReservation} from '@/hooks/reservations.hooks';
import {useTablesByFloorMap} from '@/hooks/tables.hooks';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {PermissionAction} from '@/utils/permission';
import {useUsersByOrganization} from '@/hooks/users.hooks';
import type {ScheduleReservation, ServiceReservation, Table, TableStatus} from '@/types/firestore';
import {ACTIVE_RESERVATION_STATUSES} from '@/services/reservations';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {NAV_CONTENT_HEIGHT_SM, NAV_CONTENT_HEIGHT_XS} from '@utils/layout/constants';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {useMobileNavHandler} from '@modules/dashboard/hooks/useMobileNavHandler';
import ReservationDetailModal from '@modules/reservations/components/ReservationDetailModal';
import RestaurantBookingDialog from '@modules/reservations/schedule/components/RestaurantBookingDialog';
import TableReservationsDialog from '@modules/reservations/schedule/components/TableReservationsDialog';
import {buildReservationDisplayData, type ReservationDisplayData} from '@modules/reservations/types';
import FloorCanvas from '@modules/floorEditor/components/FloorCanvas';
import FloorLoader from '@modules/floorEditor/components/FloorLoader';
import ReservationFormDialog from '@modules/floorEditor/components/ReservationFormDialog';
import {useAutoCreateFloorMap} from '@modules/floorEditor/hooks/useAutoCreateFloorMap';
import {useFloorMapViewport} from '@modules/floorEditor/hooks/useFloorMapViewport';
import {useResolveFloorMapId} from '@modules/floorEditor/hooks/useResolveFloorMapId';
import {useEventZoneLayout} from '@modules/floorEditor/hooks/useEventZoneLayout';
import {resolveEventFloor} from '@modules/floorEditor/utils/eventZoneSnapshot';
import {findTablesBySearch} from '@modules/floorEditor/utils/tableSearch';
import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useDayToDayHolds, useHeldReservations} from '@/hooks/useTableHolds';
import {useTableStatusMap} from '@/hooks/useTableStatusMap';
import {tablesAtLevel} from '@/utils/floorLevels';
import {eventBookingDefaults} from '@/utils/operations';
import {resolveVenueTimeZone} from '@/utils/venue-time';

const NO_TABLES: Table[] = [];

export type TableAction = 'add' | 'details' | 'edit';

export function deriveTableAction(pathname: string): TableAction | null {
    const last = pathname.split('/').filter(Boolean).pop();

    if (last === 'add' || last === 'details' || last === 'edit') return last;

    return null;
}

// Both busy statuses resolve to the SAME `details` READ view for every role: a
// table click must never push a host straight into a form, so editing is reached
// from the Edit button INSIDE the modal — the pattern `EventAllTablesPage` already
// uses for its own floor-plan tab. `edit` therefore survives only as a deep-link
// suffix (`…/tables/:id/edit`, also the modal's own Edit target), never as a click
// outcome. Which ACTIONS that read view offers is a separate question, resolved at
// the render site from the clicked table's status (see `selectedTableStatus`).
const TABLE_ACTION_BY_STATUS: Record<TableStatus, TableAction> = {free: 'add', reserved: 'details', occupied: 'details'};

function EventFloorPage(): React.JSX.Element {
    const {eventId, floorId, tableId} = useParams<{eventId: string; floorId: string; tableId?: string}>();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const location = useLocation();
    const action = useMemo(() => deriveTableAction(location.pathname), [location.pathname]);
    const highlightFromUrl = searchParams.get('highlight');
    const [selectedTableId, setSelectedTableId] = useState<string | undefined>(highlightFromUrl ?? undefined);

    // The event's floor is either a floor map or a snapshot of one, and the URL may carry either id.
    const {data: eventForFloor, isLoading: eventLoading} = useEvent(eventId);
    const snapshotId = eventForFloor?.floorMapSnapshotId;
    const {data: eventFloorMapData, isLoading: snapshotLoading} = useEventFloorMap(snapshotId);

    // Fallback when neither the URL nor the event names a floor.
    const queryResult = useResolveFloorMapId(eventId);
    const {floorMapId: autoFloorMapId, isCreating, isCreateError} = useAutoCreateFloorMap(eventId, queryResult);

    const {floorMapId, canvasData} = resolveEventFloor({floorId, snapshotId, snapshot: eventFloorMapData, fallbackId: autoFloorMapId});
    const floorMapQuery = useFloorMap(floorMapId);
    const floorMap = floorMapQuery.data ?? (queryResult.data?.id === floorMapId ? queryResult.data : null);

    const venueId = eventForFloor?.venueId ?? floorMap?.venueId ?? '';
    const {data: liveTables} = useTablesByFloorMap(venueId, floorMapId);
    const {allTables = NO_TABLES, canvasProps, hasSecondLevel, level, setLevel} = useEventZoneLayout(
        canvasData, venueId, floorMapId, floorMap, liveTables, tableId ?? highlightFromUrl);

    // Canvas setup
    const {viewport, containerSize, fitToScreen} = useFloorMapViewport(canvasProps.roomWidth, canvasProps.roomHeight);

    // ── Event & reservation data ──
    const organizationId = eventForFloor?.organizationId ?? floorMap?.organizationId ?? '';

    const {
        data: eventReservations,
        isPending: reservationsPending,
        isSuccess: reservationsLoaded,
        isError: reservationsFailed,
    } = useReservationsByEvent(eventId, organizationId);

    const {timeZone} = resolveVenueTimeZone(useActiveVenue().timeZone);
    const reservations = useHeldReservations(eventForFloor, eventReservations);
    const dayToDayHolds = useDayToDayHolds(eventForFloor);
    const tableStatusOverride = useTableStatusMap(reservations, dayToDayHolds);

    // ── Reservation detail modal (reserved tables) ──
    // Guests/users queries are intentionally excluded from the page isLoading
    // gate — the canvas renders immediately and display degrades to
    // "Unknown"/"—" while these load.
    const {data: guests = []} = useBookingGuests(organizationId, [...reservations, ...dayToDayHolds]);
    const {data: users = []} = useUsersByOrganization(organizationId);
    const checkInMutation = useUpdateReservation();
    const freeMutation = useFreeTable();

    const guestLookup = useMemo(
        () => new Map(guests.map((guest) => [guest.id, guest])),
        [guests]
    );

    const userLookup = useMemo(
        () => new Map(users.map((user) => [user.id, `${user.firstName} ${user.lastName}`])),
        [users]
    );

    const tableLookup = useMemo(
        () => new Map(allTables.map((table) => [table.id, table.label])),
        [allTables]
    );

    // ── Search ──
    const [search, setSearch] = useState('');
    const findTables = (query: string) => findTablesBySearch(allTables, [
        ...reservations.filter((item) => ACTIVE_RESERVATION_STATUSES.includes(item.status)), ...dayToDayHolds,
    ], guests, query);
    const foundTables = findTables(search);

    function handleSearch(query: string) {
        setSearch(query);
        const found = findTables(query);

        if (!found.length) return;

        if (!tablesAtLevel(found, level).length) setLevel(level === 1 ? 2 : 1);

        // A match can be outside the part of the map that is zoomed in on.
        fitToScreen();
    }

    // ── URL-derived reservation state ──
    // The route encodes the selected table + modal action, so this page becomes
    // deep-linkable and browser-navigation friendly. Selected table & modal
    // openness are derived from pathname params instead of local state.
    // Only an ACTIVE reservation belongs to the table: `getReservationsByEvent`
    // also returns completed and cancelled ones, and a freed table has to open a
    // clean form instead of the record of the last guests.
    const activeReservation = useMemo(
        () => tableId ? reservations.find((r) => r.tableId === tableId && ACTIVE_RESERVATION_STATUSES.includes(r.status)) : undefined,
        [tableId, reservations]
    );

    // An open form keeps its reservation even if the table is given up in the meantime because nobody checked in.
    // Wait list bookings can lack `tableId`, so without a selected table they would match here.
    const editedReservation = activeReservation
        ?? (tableId ? eventReservations?.find((r) => r.tableId === tableId && ACTIVE_RESERVATION_STATUSES.includes(r.status)) : undefined);

    // The same table can also be booked in day to day. Then it opens the list of all its guests, who can make room for the event.
    const tableDayToDay = tableId ? dayToDayHolds.filter((item) => item.tableId === tableId) : [];
    const tableBookings: ScheduleReservation[] = [...tableDayToDay, ...(activeReservation ? [activeReservation] : [])];

    const tableLabel = useMemo(() => {
        if (!tableId) return '';

        return tableLookup.get(tableId) ?? tableId;
    }, [tableId, tableLookup]);

    // Phase 2 RBAC — the route is gated on events READ, but everything this
    // page can WRITE is a reservation. The two modals therefore answer to the
    // `reservations` bits, not to `events`: a host who may run the floor but
    // not book tables gets a read-only view of the plan.
    //
    // Scope of those bits — APP-LEVEL ONLY. The Firestore rules gate WRITES with
    // `can('reservations', n)`; no `get`/`list` clause is mask-gated, so the
    // reservation read below (and the guest PII behind it) is org-scoped and
    // ungated BY DESIGN. `reservations: 0` does not hide the floor plan from a
    // viewer — it removes the write affordances. See the read-policy note in
    // `EventAllTablesPage`.
    const {can} = usePermissionGate();
    const canCreateReservation = can('reservations', PermissionAction.CREATE);
    const canUpdateReservation = can('reservations', PermissionAction.UPDATE);

    // Day-to-day guests open in the restaurant's own form, over the details they were opened from.
    const [dayToDayForm, setDayToDayForm] = useState<{reservation: ServiceReservation; openedAt: string} | null>(null);
    const editedDayToDay = dayToDayForm && canUpdateReservation && action === 'details' && dayToDayForm.openedAt === location.key ? dayToDayForm.reservation : null;

    // A read-only host must not be pushed into a form by a table click, so a
    // modal only opens for the bit that permits it.
    const isFormDialogOpen = (action === 'add' || action === 'edit')
        && (action === 'add' ? canCreateReservation : canUpdateReservation)
        && (action !== 'edit' || !!editedReservation);

    // The details modal is the READ view; its own Edit / Check In actions are
    // suppressed inside the modal by withholding those callbacks.
    const detailModalOpen = action === 'details' && !editedDayToDay;

    // Which actions the READ view may offer is a separate question, and for
    // Check In the answer is the CLICKED table's derived status rather than the
    // reservation's own status. Check In is the `reserved → occupied` write, so
    // on a table that is already occupied it is an action with no meaning left
    // and the affordance is withheld — the reservation alone cannot decide this,
    // because `arrived` derives `occupied` at the table level while the modal's
    // own `checked_in` guard is still false.
    const selectedTableStatus = tableId ? tableStatusOverride[tableId] : undefined;

    const plainFloorPath = useMemo(() => {
        const base = `/operations/events/${eventId}/floors/${floorId}`;
        const h = searchParams.get('highlight');

        const query = new URLSearchParams();

        if (h) query.set('highlight', h);

        if (hasSecondLevel) query.set('level', String(level));

        return query.size ? `${base}?${query}` : base;
    }, [eventId, floorId, searchParams, hasSecondLevel, level]);

    const closeRouteDialog = useCloseRouteDialog(plainFloorPath);

    // A deep link into `…/tables/:id/add` (or `/edit`) bypasses the table click
    // that normally picks a permitted suffix, so the route itself can land a
    // read-only viewer on a URL that renders no form. Bounce to the plain floor
    // view instead of leaving a dead URL in the address bar. `replace` keeps the
    // denied URL out of history, and `plainFloorPath` preserves `?highlight=` so
    // the selected table stays selected.
    //
    // The `/edit` denial is gated on the reservations read having SETTLED. A cold
    // deep link (paste, hard refresh, bookmark) mounts this page before the event
    // has resolved, so `organizationId` is `''` and the query is DISABLED: its
    // data is `[]`, `activeReservation` is `undefined` and "no UPDATE bit OR no
    // reservation yet" is indistinguishable from a genuine denial. Evaluating the
    // redirect on that first commit bounced EVERY permitted user's `/edit` link —
    // only SPA navigation (warm query cache) ever opened the form. Waiting for the
    // read means the modal simply opens once the reservation lands
    // (`isFormDialogOpen` already handles the not-yet-resolved case by keeping it
    // shut for one render).
    const reservationsSettled = reservationsLoaded || reservationsFailed || !reservationsPending;

    const shouldRedirect = (action === 'add' && !canCreateReservation)
        || (action === 'edit' && reservationsSettled && (!canUpdateReservation || (reservationsLoaded && !editedReservation)));

    useEffect(() => {
        if (shouldRedirect) {
            navigate(plainFloorPath, {replace: true});
        }
    }, [shouldRedirect, navigate, plainFloorPath]);

    const detailDisplayData: ReservationDisplayData | null = useMemo(
        () => activeReservation
            ? buildReservationDisplayData(activeReservation, guestLookup, userLookup, tableLookup, timeZone)
            : null,
        [activeReservation, guestLookup, userLookup, tableLookup, timeZone]
    );

    // ── Handlers ──

    const handleTableClick = useCallback(
        (tableId: string) => {
            const status = tableStatusOverride[tableId];
            const hasActiveReservation = dayToDayHolds.some((item) => item.tableId === tableId) ||
                reservations.some((r) => r.tableId === tableId && ACTIVE_RESERVATION_STATUSES.includes(r.status));

            // Both busy statuses resolve to `details`, and that read view needs an
            // ACTIVE reservation to render anything — a busy table carrying only
            // stale completed/cancelled docs would open a modal with nothing in
            // it. Keying this guard on the resolved action rather than on
            // `reserved` therefore covers `occupied` too: with nothing to read,
            // the click falls through to the permission ladder below, which
            // offers the create form — or nothing at all when no write is
            // permitted — instead of a `details` route that renders nothing.
            const preferred = TABLE_ACTION_BY_STATUS[status] ?? 'add';

            // A read-only host keeps the READ affordances and loses the writes:
            // `add` needs reservations CREATE, and a table with no active
            // reservation has nothing to show — so it just clears the selection
            // instead of opening a form that cannot save. There is no `edit`
            // branch any more: no status resolves to it and the read view needs
            // no bit at all, so the `/edit` deep link (and the modal's Edit
            // button, which targets it) is the only way into the form.
            let suffix = preferred === 'details' && !hasActiveReservation ? 'add' : preferred;

            if (suffix === 'add' && !canCreateReservation) {
                if (canUpdateReservation && hasActiveReservation) {
                    // The CREATE-less fallback to the read view is reachable from
                    // a `free` table too, so it re-checks `hasActiveReservation`
                    // instead of reusing `suffix`.
                    suffix = 'details';
                } else {
                    // Denied: leave the selection exactly as it was. Toggling it
                    // before this branch (as the highlight used to) made a denied
                    // click silently clear or move the selection, contradicting
                    // the comment above.
                    return;
                }
            }

            // Clear highlight if this is the highlighted table — only once the
            // click is known to lead somewhere.
            setSelectedTableId((prev) => prev === tableId ? undefined : prev);

            navigate(`/operations/events/${eventId}/floors/${floorId}/tables/${tableId}/${suffix}${location.search ?? ''}`);
        },
        [
            eventId,
            floorId,
            reservations,
            dayToDayHolds,
            tableStatusOverride,
            navigate,
            canCreateReservation,
            canUpdateReservation,
            location.search,
        ]
    );

    const handleReservationDialogClose = closeRouteDialog;

    const openTableForm = (form: 'add' | 'edit') =>
        navigate(`/operations/events/${eventId}/floors/${floorId}/tables/${tableId}/${form}${location.search ?? ''}`);

    const handleListEdit = (id: string) => {
        const dayToDay = tableDayToDay.find((item) => item.id === id);

        if (dayToDay) setDayToDayForm({reservation: dayToDay, openedAt: location.key});
        else openTableForm('edit');
    };

    const handleDetailModalClose = closeRouteDialog;

    const handleCheckIn = (reservationId: string) => {
        if (!tableBookings.some(({id}) => id === reservationId)) return;

        // Close the modal only when the write succeeds — closing on navigate
        // would hide a failed check-in (offline/permission/quota) as success.
        checkInMutation.mutate({reservationId, data: {status: 'checked_in'}}, {onSuccess: closeRouteDialog});
    };

    // ── Mobile bottom nav ──
    const {isDrawerOpen, toggleDrawer} = useDrawer();
    const handleMobileNavChange = useMobileNavHandler();

    // ── Loading state — block rendering until ALL queries settle ──
    const isLoading = eventLoading
        || snapshotLoading
        || floorMapQuery.isLoading
        || queryResult.isLoading;

    // A snapshot carries its own layout, so it does not need the floor map it was made from.
    const layoutFailed = floorMapQuery.isError && !floorMap && !canvasData;

    const hasFailed = queryResult.isError || isCreateError || layoutFailed;
    const showsFloor = !isLoading && !hasFailed && !isCreating && !!floorMapId;

    function renderContent(): React.ReactNode {
        if (isLoading) {
            return <FloorLoader/>;
        }

        // ── Error state ──
        if (hasFailed) {
            return (
                <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', p: 3}}>
                    <Typography color='error'>Failed to load floor plan</Typography>
                </Box>
            );
        }

        // ── Creating floor map ──
        if (isCreating) {
            return <FloorLoader label='Creating floor plan'/>;
        }

        // ── No floor map fallback ──
        if (!floorMapId) {
            return (
                <Box
                    sx={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        height: '100%',
                        gap: 2,
                        p: 3,
                    }}
                >
                    <MapOutlinedIcon sx={{fontSize: 72, color: 'text.secondary', opacity: 0.6}} />
                    <Typography variant='h5' sx={{fontWeight: 600, textAlign: 'center'}}>
                        No dedicated floors found
                    </Typography>
                    <Typography
                        variant='body1'
                        sx={{color: 'text.secondary', textAlign: 'center', maxWidth: 420, lineHeight: 1.6}}
                    >
                        Please create and assign a floor to this event.
                    </Typography>
                    <Button
                        variant='contained'
                        startIcon={<ArrowBackRoundedIcon />}
                        onClick={() => navigate(-1)}
                        sx={{
                            mt: 2,
                            textTransform: 'none',
                            fontWeight: 600,
                            borderRadius: 1.5,
                            px: 2.5,
                            background: 'linear-gradient(135deg, #5B8CFF 0%, #7C5CFC 100%)',
                            boxShadow: '0 4px 16px rgba(91, 140, 255, 0.25)',
                            '&:hover': {
                                background: 'linear-gradient(135deg, #4A7AE8 0%, #6B4BEB 100%)',
                                boxShadow: '0 6px 20px rgba(91, 140, 255, 0.35)',
                            },
                        }}
                    >
                        Go Back
                    </Button>
                </Box>
            );
        }

        // ── Render read-only floor canvas with clickable tables ──
        return (
            <>


                {/* Canvas wrapper — fills remaining space */}
                <Box sx={{width: '100%', flex: 1, position: 'relative', overflow: 'hidden'}}>
                    <FloorCanvas
                        {...viewport}
                        eventId={eventId ?? ''}
                        floorMapId={floorMapId}
                        {...canvasProps}
                        venueId={venueId}
                        canvasContainerRef={containerSize.ref}
                        containerWidth={containerSize.width}
                        containerHeight={containerSize.height}
                        showGrid={false}
                        previewMode={true}
                        tableClickable={true}
                        selectedTableId={search.trim() ? undefined : selectedTableId}
                        highlightedTableIds={foundTables.map((table) => table.id)}
                        onTableClick={handleTableClick}
                        tableStatusOverride={tableStatusOverride}
                    />
                    {search.trim() && !foundTables.length && (
                        <Typography role='status' variant='body2' sx={{
                            position: 'absolute', top: 12, left: 0, right: 0, px: 2, textAlign: 'center', color: 'text.secondary', pointerEvents: 'none',
                        }}>
                            No table found
                        </Typography>
                    )}
                </Box>

                {/* Reservation form dialog — URL-driven (add | edit) */}
                <ReservationFormDialog
                    open={isFormDialogOpen}
                    onClose={handleReservationDialogClose}
                    tableLabel={tableLabel}
                    tableId={tableId ?? ''}
                    eventId={eventId ?? ''}
                    venueId={venueId}
                    organizationId={organizationId}
                    existingReservation={action === 'add' ? undefined : editedReservation}
                    {...eventBookingDefaults(eventForFloor)}
                />

                {editedDayToDay && (
                    <RestaurantBookingDialog
                        reservation={editedDayToDay}
                        tableId={tableId}
                        floorId={floorMapId}
                        canDelete={can('reservations', PermissionAction.DELETE)}
                        onClose={closeRouteDialog}
                    />
                )}

                {detailModalOpen && tableDayToDay.length > 0 && (
                    <TableReservationsDialog
                        tableLabel={tableLabel}
                        bookings={tableBookings}
                        bookedFor={(booking) => booking.bookingType === 'service' ? 'Day to day' : eventForFloor?.name}
                        guests={guests}
                        timeZone={timeZone}
                        canUpdate={canUpdateReservation}
                        pending={checkInMutation.isPending || freeMutation.isPending}
                        error={(checkInMutation.error ?? freeMutation.error)?.message ?? ''}
                        errorRevision={checkInMutation.failureCount + freeMutation.failureCount}
                        onErrorClose={() => { checkInMutation.reset(); freeMutation.reset(); }}
                        onEdit={handleListEdit}
                        onCheckIn={handleCheckIn}
                        onFree={({id}) => freeMutation.mutate(id, {onSuccess: closeRouteDialog})}
                        // An event has one reservation per table.
                        onAdd={canCreateReservation && !activeReservation ? () => openTableForm('add') : undefined}
                        onClose={closeRouteDialog}
                    />
                )}

                {/* Busy-table detail modal — the shared READ view every role gets for a
                    reserved OR occupied table (editing is reached from the Edit button
                    inside it, as on `EventAllTablesPage`).

                    `onEdit` stays gated on `reservations` UPDATE alone. `onCheckIn` adds
                    the clicked table's derived status: Check In is the `reserved →
                    occupied` write, so on an already-occupied table the callback
                    is withheld and the modal REMOVES the button rather than
                    rendering it dead — the same callback-presence pattern that
                    hides Edit from a read-only host. */}
                <ReservationDetailModal
                    open={detailModalOpen && !!activeReservation && !tableDayToDay.length}
                    reservation={detailDisplayData}
                    onClose={handleDetailModalClose}
                    isCheckInPending={checkInMutation.isPending}
                    errorMessage={checkInMutation.error?.message}
                    onErrorClose={checkInMutation.reset}
                    hideFloorPlanAction
                    onEdit={canUpdateReservation ? () => openTableForm('edit') : undefined}
                    onCheckIn={canUpdateReservation && selectedTableStatus !== 'occupied'
                        ? handleCheckIn
                        : undefined}
                />
            </>
        );
    }

    return (
        <Box sx={{
            display: 'flex',
            flexDirection: 'column',
            height: {xs: ['100vh', '100dvh'], sm: ['100vh', '100dvh']},
            overflow: 'hidden',
            background: 'radial-gradient(ellipse at 50% 0%, rgba(91, 140, 255, 0.03) 0%, transparent 60%)',
        }}>
            <Box sx={{display: 'flex', flexDirection: 'column', height: {xs: NAV_CONTENT_HEIGHT_XS, sm: NAV_CONTENT_HEIGHT_SM}, overflow: 'hidden'}}>
                {/* Fixed header section */}
                <FloorPlanPageHeader
                    title={eventForFloor?.name || ''}
                    description='View, manage and organize all your tables.'
                    onBack={() => navigate('/operations/events')}
                    onRecenter={fitToScreen}
                    onOpenMenu={toggleDrawer}
                    dividerSpacing={2}
                    actions={showsFloor && (
                        <Stack direction='row' sx={{alignItems: 'center', gap: 1.5, width: {xs: '100%', sm: 'auto'}}}>
                            <SearchInput dense value={search} onChange={handleSearch} placeholder='Search for guests...'
                                sx={{flex: {xs: 1, sm: 'none'}, minWidth: 0, width: {sm: 220}}} />
                            {hasSecondLevel && <FloorLevelSwitch level={level} onChange={setLevel}/>}
                        </Stack>
                    )}
                />

                {/* Content area */}
                <Box sx={{flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minHeight: 0}}>
                    {renderContent()}
                </Box>
            </Box>
            <MobileBottomNav
                value='events'
                isMenuActive={isDrawerOpen}
                onChange={handleMobileNavChange}
            />
        </Box>
    );
}

export default EventFloorPage;
