import React, {useRef, useMemo, useCallback, useEffect, useState} from 'react';
import {useLocation, useNavigate, useParams, useSearchParams} from 'react-router-dom';
import {Box, Button, CircularProgress, Container, Divider, IconButton, Typography} from '@mui/material';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import CenterFocusStrong from '@mui/icons-material/CenterFocusStrong';
import MapOutlinedIcon from '@mui/icons-material/MapOutlined';
import MenuOutlined from '@mui/icons-material/MenuOutlined';
import type Konva from 'konva';

import {useEvent} from '@/hooks/events.hooks';
import {useGuestsByOrganization} from '@/hooks/guests.hooks';
import {useEventFloorMap} from '@/hooks/eventFloorMaps.hooks';
import {useFloorMap} from '@/hooks/floorMaps.hooks';
import {useReservationsByEvent, useUpdateReservation} from '@/hooks/reservations.hooks';
import {useTablesByFloorMap} from '@/hooks/tables.hooks';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {PermissionAction} from '@/utils/permission';
import {useUsersByOrganization} from '@/hooks/users.hooks';
import type {TableStatus} from '@/types/firestore';
import {ACTIVE_RESERVATION_STATUSES} from '@/services/reservations';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {NAV_CONTENT_HEIGHT_SM, NAV_CONTENT_HEIGHT_XS} from '@utils/layout/constants';
import type {MobileSection} from '@modules/dashboard/types';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import ReservationDetailModal from '@modules/reservations/components/ReservationDetailModal';
import {buildReservationDisplayData, type ReservationDisplayData} from '@modules/reservations/types';
import FloorCanvas from '@modules/floorEditor/components/FloorCanvas';
import ReservationFormDialog from '@modules/floorEditor/components/ReservationFormDialog';
import {useAutoCreateFloorMap} from '@modules/floorEditor/hooks/useAutoCreateFloorMap';
import {useCanvasZoom} from '@modules/floorEditor/hooks/useCanvasZoom';
import {useContainerSize} from '@modules/floorEditor/hooks/useContainerSize';
import {useResolveFloorMapId} from '@modules/floorEditor/hooks/useResolveFloorMapId';
import type {CanvasViewportRef} from '@modules/floorEditor/types';
import {ROOM_WIDTH, ROOM_HEIGHT, ROOM_BOUNDARY_PADDING} from '@modules/floorEditor/utils/gridUtils';
import {DEFAULT_GRID_STEP} from '@modules/floorEditor/utils/snapUtils';
import {useTableStatusMap} from '@/hooks/useTableStatusMap';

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

    // Floor map resolution — supports both event snapshot and active floor map
    // Priority: Event's floorMapSnapshotId (direct floorMaps ref) → eventFloorMaps snapshot → active venue floor map
    const {data: eventForFloor, isLoading: eventLoading} = useEvent(eventId);
    const snapshotId = eventForFloor?.floorMapSnapshotId;

    // floorMapSnapshotId is a floorMaps document ID — fetch directly
    const directFloorMap = useFloorMap(snapshotId);

    // Legacy event floor map snapshot path
    const {data: eventFloorMapData, isLoading: snapshotLoading} = useEventFloorMap(snapshotId);
    const originalFloorMapId = eventFloorMapData?.originalFloorMapId;
    const snapshotFloorMap = useFloorMap(originalFloorMapId);

    // Standard resolution (fallback when no snapshot)
    const queryResult = useResolveFloorMapId(eventId);

    const {floorMapId: autoFloorMapId, isCreating, isCreateError} = useAutoCreateFloorMap(eventId, queryResult);

    // Determine which floor map ID to use
    // floorId from URL takes highest priority, then existing resolution chain
    const floorMapId = floorId ?? originalFloorMapId ?? snapshotId ?? autoFloorMapId;
    const activeMap = snapshotFloorMap.data ?? directFloorMap.data ?? queryResult.data;

    // Derived values
    const roomWidth = activeMap?.canvasWidth ?? ROOM_WIDTH;
    const roomHeight = activeMap?.canvasHeight ?? ROOM_HEIGHT;
    const floorBgColor = activeMap?.backgroundColor ?? '#333333';
    const gridStep = activeMap?.gridStep ?? DEFAULT_GRID_STEP;

    // Canvas setup
    const stageRef = useRef<Konva.Stage | null>(null);
    const containerSize = useContainerSize();
    const canvasViewportRef = useRef<CanvasViewportRef>({
        scale: 1,
        position: {x: 0, y: 0},
        containerSize: {width: 0, height: 0},
    });

    const panBoundsConfig = useMemo(() => ({
        roomWidth,
        roomHeight,
        padding: ROOM_BOUNDARY_PADDING,
    }), [roomWidth, roomHeight]);

    const {
        fitToScreen,
        handleDragEnd,
        handleDragStart,
        handleWheel,
        isDragging,
        position,
        scale,
        transformRef,
        commitTransform,
    } = useCanvasZoom(stageRef, panBoundsConfig, containerSize, roomWidth, roomHeight, true);

    // ── Event & reservation data ──
    // eventForFloor is already fetched above for floor map resolution
    const organizationId = eventForFloor?.organizationId ?? activeMap?.organizationId ?? '';
    const venueId = eventForFloor?.venueId ?? activeMap?.venueId ?? '';

    const {
        data: reservations = [],
        isPending: reservationsPending,
        isSuccess: reservationsLoaded,
        isError: reservationsFailed,
    } = useReservationsByEvent(eventId, organizationId);

    const {data: tables = []} = useTablesByFloorMap(venueId, floorMapId);

    const tableStatusOverride = useTableStatusMap(reservations);

    // ── Reservation detail modal (reserved tables) ──
    // Guests/users queries are intentionally excluded from the page isLoading
    // gate — the canvas renders immediately and display degrades to
    // "Unknown"/"—" while these load.
    const {data: guests = []} = useGuestsByOrganization(organizationId);
    const {data: users = []} = useUsersByOrganization(organizationId);
    const checkInMutation = useUpdateReservation();

    const guestLookup = useMemo(
        () => new Map(guests.map((guest) => [guest.id, guest])),
        [guests]
    );

    const userLookup = useMemo(
        () => new Map(users.map((user) => [user.id, `${user.firstName} ${user.lastName}`])),
        [users]
    );

    const tableLookup = useMemo(
        () => new Map(tables.map((table) => [table.id, table.label])),
        [tables]
    );

    // ── URL-derived reservation state ──
    // The route encodes the selected table + modal action, so this page becomes
    // deep-linkable and browser-navigation friendly. Selected table & modal
    // openness are derived from pathname params instead of local state.
    const activeReservation = useMemo(() => {
        if (!tableId) return undefined;
        const tableReservations = reservations.filter((r) => r.tableId === tableId);

        // Prefer the ACTIVE reservation for this table — getReservationsByEvent
        // returns ALL statuses incl. stale completed/cancelled docs; find() alone
        // can pick the wrong one (bug: editing a stale doc overwrote the wrong
        // reservation's status).
        return tableReservations.find((r) => ACTIVE_RESERVATION_STATUSES.includes(r.status))
            ?? tableReservations[0];
    }, [tableId, reservations]);

    const tableLabel = useMemo(() => {
        if (!tableId) return '';

        return tables.find((t) => t.id === tableId)?.label ?? tableId;
    }, [tableId, tables]);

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

    // A read-only host must not be pushed into a form by a table click, so a
    // modal only opens for the bit that permits it.
    const isFormDialogOpen = (action === 'add' || action === 'edit')
        && (action === 'add' ? canCreateReservation : canUpdateReservation)
        && (action !== 'edit' || !!activeReservation);

    // The details modal is the READ view; its own Edit / Check In actions are
    // suppressed inside the modal by withholding those callbacks.
    const detailModalOpen = action === 'details';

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

        return h ? `${base}?highlight=${h}` : base;
    }, [eventId, floorId, searchParams]);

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
        || (action === 'edit' && reservationsSettled && !canUpdateReservation);

    useEffect(() => {
        if (shouldRedirect) {
            navigate(plainFloorPath, {replace: true});
        }
    }, [shouldRedirect, navigate, plainFloorPath]);

    const detailDisplayData: ReservationDisplayData | null = useMemo(
        () => activeReservation
            ? buildReservationDisplayData(activeReservation, guestLookup, userLookup, tableLookup)
            : null,
        [activeReservation, guestLookup, userLookup, tableLookup]
    );

    // ── Handlers ──

    const handleTableClick = useCallback(
        (tableId: string) => {
            const status = tableStatusOverride[tableId];
            const hasActiveReservation = reservations
                .filter((r) => r.tableId === tableId)
                .some((r) => ACTIVE_RESERVATION_STATUSES.includes(r.status));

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

            navigate(`/operations/events/${eventId}/floors/${floorId}/tables/${tableId}/${suffix}`);
        },
        [
            eventId,
            floorId,
            reservations,
            tableStatusOverride,
            navigate,
            canCreateReservation,
            canUpdateReservation,
        ]
    );

    const handleReservationDialogClose = useCallback(() => {
        navigate(plainFloorPath);
    }, [navigate, plainFloorPath]);

    const handleDetailModalClose = useCallback(() => {
        navigate(plainFloorPath);
    }, [navigate, plainFloorPath]);

    const handleCheckIn = useCallback(
        (_id: string) => {
            if (!activeReservation) return;

            // Close the modal only when the write succeeds — closing on navigate
            // would hide a failed check-in (offline/permission/quota) as success.
            checkInMutation.mutate(
                {
                    reservationId: activeReservation.id,
                    data: {status: 'checked_in'},
                },
                {onSuccess: () => navigate(plainFloorPath)}
            );
        },
        [checkInMutation, activeReservation, navigate, plainFloorPath]
    );

    // ── Mobile bottom nav ──
    const [mobileSection, setMobileSection] = useState<MobileSection>('overview');
    const {isDrawerOpen, toggleDrawer, closeDrawer} = useDrawer();

    const handleMobileNavChange = useCallback((section: MobileSection) => {
        setMobileSection(section);

        switch (section) {
            case 'overview':
                closeDrawer();
                navigate('/dashboard');
                break;
            case 'events':
                closeDrawer();
                navigate('/operations/events');
                break;
            case 'reservations':
                closeDrawer();
                navigate('/operations/reservations');
                break;
            case 'menu':
                toggleDrawer();
                break;
        }
    }, [navigate, toggleDrawer, closeDrawer]);

    // ── Loading state — block rendering until ALL queries settle ──
    const isLoading = eventLoading
        || directFloorMap.isLoading
        || snapshotLoading
        || snapshotFloorMap.isLoading
        || queryResult.isLoading;

    function renderContent(): React.ReactNode {
        if (isLoading) {
            return (
                <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%'}}>
                    <CircularProgress />
                </Box>
            );
        }

        // ── Error state ──
        if (queryResult.isError || isCreateError) {
            return (
                <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', p: 3}}>
                    <Typography color='error'>Failed to load floor plan</Typography>
                </Box>
            );
        }

        // ── Creating floor map ──
        if (isCreating) {
            return (
                <Box sx={{display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 2}}>
                    <CircularProgress />
                    <Typography sx={{color: 'text.secondary'}}>Creating floor plan...</Typography>
                </Box>
            );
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
                        eventId={eventId ?? ''}
                        floorMapId={floorMapId}
                        venueId={venueId}
                        canvasViewportRef={canvasViewportRef}
                        gridStep={gridStep}
                        stageRef={stageRef}
                        canvasContainerRef={containerSize.ref}
                        containerWidth={containerSize.width}
                        containerHeight={containerSize.height}
                        scale={scale}
                        position={position}
                        handleWheel={handleWheel}
                        handleDragEnd={handleDragEnd}
                        handleDragStart={handleDragStart}
                        isDragging={isDragging}
                        showGrid={false}
                        previewMode={true}
                        tableClickable={true}
                        selectedTableId={selectedTableId}
                        backgroundColor={floorBgColor}
                        roomWidth={roomWidth}
                        roomHeight={roomHeight}
                        onTableClick={handleTableClick}
                        panBoundsConfig={panBoundsConfig}
                        transformRef={transformRef}
                        commitTransform={commitTransform}
                        tableStatusOverride={tableStatusOverride}
                    />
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
                    existingReservation={activeReservation}
                />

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
                    open={detailModalOpen && !!activeReservation}
                    reservation={detailDisplayData}
                    onClose={handleDetailModalClose}
                    isCheckInPending={checkInMutation.isPending}
                    hideFloorPlanAction
                    onEdit={canUpdateReservation
                        ? () => navigate(`/operations/events/${eventId}/floors/${floorId}/tables/${tableId}/edit`)
                        : undefined}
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
                <Box sx={{flexShrink: 0}}>
                    <Container maxWidth='lg' sx={[{pt: {xs: 2, md: 3}}, {pt: {xs: 'calc(16px + env(safe-area-inset-top))', md: 3}}]}>
                        {/* Header — arrow + title + burger (desktop only) */}
                        <Box sx={{display: 'flex', alignItems: 'center', mb: '5px', gap: 1}}>
                            <IconButton onClick={() => navigate(-1)} sx={{color: 'text.secondary'}}>
                                <ArrowBackRoundedIcon />
                            </IconButton>
                            <Typography variant='h4' sx={{fontWeight: 700, fontSize: {xs: '1.35rem', md: '1.75rem'}, flex: 1}}>
                                {eventForFloor?.name || ''}
                            </Typography>
                            <IconButton onClick={fitToScreen} sx={{color: 'text.secondary'}} aria-label='recenter floor map'>
                                <CenterFocusStrong />
                            </IconButton>
                            <IconButton onClick={toggleDrawer} sx={{display: {xs: 'none', md: 'inline-flex'}, color: 'text.secondary'}}>
                                <MenuOutlined />
                            </IconButton>
                        </Box>
                        <Typography variant='body1' sx={{mb: '5px', color: 'rgba(255, 255, 255, 0.25)'}}>
                            View, manage and organize all your tables.
                        </Typography>
                        <Divider sx={{mb: 2, borderColor: 'rgba(255, 255, 255, 0.08)'}} />
                    </Container>
                </Box>

                {/* Content area */}
                <Box sx={{flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minHeight: 0}}>
                    {renderContent()}
                </Box>
            </Box>
            <MobileBottomNav
                value={mobileSection}
                isMenuActive={isDrawerOpen}
                onChange={handleMobileNavChange}
            />
        </Box>
    );
}

export default EventFloorPage;
