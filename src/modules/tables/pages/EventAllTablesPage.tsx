import React, {useCallback, useMemo, useState, useRef} from 'react';
import {useNavigate, useParams} from 'react-router-dom';
import {
    Box, Button, Container, Divider, IconButton, InputAdornment,
    Menu, MenuItem, Pagination, Stack, TextField,
    ToggleButton, ToggleButtonGroup, Typography,
    useMediaQuery, useTheme,
    type Theme,
} from '@mui/material';
import {
    AddOutlined, ArrowBackRounded, CalendarMonthOutlined,
    CenterFocusStrongOutlined, ChevronRight,
    GridViewOutlined, MenuOutlined,
    PeopleOutlined, RemoveOutlined,
    SearchRounded, TableBarOutlined, ViewListOutlined,
} from '@mui/icons-material';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import MapOutlined from '@mui/icons-material/MapOutlined';
import type Konva from 'konva';

import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import {useFloorMap} from '@/hooks/floorMaps.hooks';
import type {GuestProfile, Reservation} from '@/types/firestore';
import {useEvent} from '@/hooks/events.hooks';
import {useGuestsByOrganization} from '@/hooks/guests.hooks';
import {useTablesByFloorMap} from '@/hooks/tables.hooks';
import {useEventFloorMap} from '@/hooks/eventFloorMaps.hooks';
import {useReservationsByEvent, useUpdateReservation} from '@/hooks/reservations.hooks';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {useUsersByOrganization} from '@/hooks/users.hooks';
import {PermissionAction} from '@/utils/permission';
import {ACTIVE_RESERVATION_STATUSES} from '@/services/reservations';
import FloorCanvas from '@modules/floorEditor/components/FloorCanvas';
import ReservationFormDialog from '@modules/floorEditor/components/ReservationFormDialog';
import ReservationDetailModal from '@modules/reservations/components/ReservationDetailModal';
import {buildReservationDisplayData, type ReservationDisplayData} from '@modules/reservations/types';
import {useCanvasZoom} from '@modules/floorEditor/hooks/useCanvasZoom';
import {useContainerSize} from '@modules/floorEditor/hooks/useContainerSize';
import type {CanvasViewportRef} from '@modules/floorEditor/types';
import {ROOM_WIDTH, ROOM_HEIGHT, ROOM_BOUNDARY_PADDING} from '@modules/floorEditor/utils/gridUtils';
import {DEFAULT_GRID_STEP} from '@modules/floorEditor/utils/snapUtils';
import {getOnFloorMapTables} from '@modules/floorEditor/utils/tableUtils';
import {useTableStatusMap} from '@/hooks/useTableStatusMap';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {NAV_CONTENT_HEIGHT_XS} from '@utils/layout/constants';
import {renderClearSearchAdornment} from '@utils/mui/clearSearchAdornment';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import TableCard from '@modules/tables/components/TableCard';


const PAGE_SIZE = 10;

const STATUS_ICONS = {
    table: TableBarOutlined,
    people: PeopleOutlined,
    calendar: CalendarMonthOutlined,
} as const;

// ── Stat Card Component ──
interface StatCardProps {
    icon: keyof typeof STATUS_ICONS;
    value: number;
    title: string;
    subtitle: string;
    color: string;
    glowColor: string;
    isActive: boolean;
    onClick: () => void;
    sx?: Record<string, unknown>;
}

function StatCard({icon, value, title, subtitle, color, glowColor, isActive, onClick, sx}: StatCardProps): React.JSX.Element {
    const Icon = STATUS_ICONS[icon];

    return (
        <Box
            onClick={onClick}
            sx={{
                flex: 1, p: {xs: 0.6, sm: 1.75}, borderRadius: {xs: 1.5, sm: 2.5},
                bgcolor: 'background.paper',
                border: '1.5px solid',
                borderColor: isActive ? color : 'borderPrimary',
                boxShadow: isActive ? `0 0 24px ${glowColor}` : `0 0 20px ${glowColor}08`,
                minWidth: 0,
                cursor: 'pointer',
                transition: 'all 0.25s ease',
                '&:hover': {
                    borderColor: isActive ? color : 'rgba(255,255,255,0.15)',
                    boxShadow: isActive ? `0 0 28px ${glowColor}` : `0 0 20px ${glowColor}15`,
                },
                ...sx,
            }}
        >
            <Box sx={{display: 'flex', alignItems: 'center', gap: {xs: 0.5, sm: 1}, mb: {xs: 0.25, sm: 1},
                justifyContent: {xs: 'center', sm: 'flex-start'},
            }}>
                <Box sx={{
                    width: {xs: 22, sm: 34}, height: {xs: 22, sm: 34}, borderRadius: {xs: 1, sm: 1.5},
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    bgcolor: `${color}15`,
                }}>
                    <Icon sx={{fontSize: {xs: 13, sm: 18}, color}} />
                </Box>
            </Box>
            <Typography sx={{fontWeight: 800, fontSize: {xs: '0.85rem', sm: '1.5rem'}, color: 'text.primary', lineHeight: {xs: 1.3, sm: 1.2}, mb: 0,
                textAlign: {xs: 'center', sm: 'left'},
            }}>
                {value}
            </Typography>
            <Typography sx={{fontWeight: 600, fontSize: {xs: '0.5rem', sm: '0.75rem'}, color: 'text.primary', mb: 0,
                textAlign: {xs: 'center', sm: 'left'}, lineHeight: {xs: 1.2, sm: 1.3},
            }}>
                {title}
            </Typography>
            {subtitle && (
                <Typography sx={{fontSize: {xs: '0.45rem', sm: '0.65rem'}, color: 'text.disabled',
                    display: {xs: 'none', sm: 'block'},
                }}>
                    {subtitle}
                </Typography>
            )}
        </Box>
    );
}

function EventAllTablesPage(): React.JSX.Element {
    const navigate = useNavigate();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const {isDrawerOpen, toggleDrawer, closeDrawer} = useDrawer();
    const {eventId} = useParams<{eventId: string}>();
    // ── Data fetching ──
    const {data: event, isLoading: eventLoading, isError: eventError} = useEvent(eventId);
    const floorMapSnapshotId = event?.floorMapSnapshotId;

    const {data: eventFloorMap, isLoading: floorMapLoading} = useEventFloorMap(floorMapSnapshotId);
    const floorMapId = eventFloorMap?.originalFloorMapId ?? floorMapSnapshotId;

    const {data: tables, isLoading: tablesLoading} = useTablesByFloorMap(event?.venueId ?? '', floorMapId);
    const {data: reservations} = useReservationsByEvent(eventId, event?.organizationId ?? '');
    const {data: floorMapData, isLoading: floorMapDataLoading} = useFloorMap(floorMapId);

    const {can} = usePermissionGate();
    const canCreateReservation = can('reservations', PermissionAction.CREATE);
    const canUpdateReservation = can('reservations', PermissionAction.UPDATE);

    // Derive per-event table status from reservations (not from table doc)
    const tableStatusOverride = useTableStatusMap(reservations);

    // Resolve org ID for guest lookup
    const pageOrganizationId = event?.organizationId ?? '';
    // Fetch all guests to resolve guest names on table cards
    const {data: guests} = useGuestsByOrganization(pageOrganizationId);
    const guestLookup = useMemo(() => {
        const map = new Map<string, string>();

        if (!guests) return map;

        for (const g of guests) {
            const name = [g.firstName, g.lastName].filter(Boolean).join(' ');
            map.set(g.id, name || 'Unknown');
        }

        return map;
    }, [guests]);

    // ── Reservation detail modal lookups ──
    // `buildReservationDisplayData` needs the guest PROFILE (phone/email/tags),
    // not the display name the cards and the search box use above, so the two
    // maps are kept side by side rather than reshaping the existing one.
    const detailGuestLookup = useMemo(
        () => new Map<string, GuestProfile>((guests ?? []).map((guest) => [guest.id, guest])),
        [guests]
    );

    // Creator-name lookup — same `useUsersByOrganization` + name-map pattern as
    // `useReservationsPage`.
    const {data: users} = useUsersByOrganization(pageOrganizationId);
    const userLookup = useMemo(() => {
        const map = new Map<string, string>();

        for (const user of users ?? []) {
            // Intentional divergence from EventFloorPage's lookup (no `|| email`
            // there): falling back to the email keeps the creator column in the
            // read-only details modal populated — `buildReservationDisplayData`
            // renders `—` for an empty string — and it is strictly better than
            // blank. Kept deliberate so a future "consistency" pass does not
            // reintroduce the blank.
            map.set(user.id, `${user.firstName} ${user.lastName}`.trim() || user.email);
        }

        return map;
    }, [users]);

    const tableLookup = useMemo(
        () => new Map<string, string>((tables ?? []).map((table) => [table.id, table.label])),
        [tables]
    );
    // Build table→reservation map: for each table, find the first active reservation
    const tableReservationMap = useMemo(() => {
        const map = new Map<string, Reservation>();

        if (!reservations || !tables) return map;
        const activeStatuses = new Set(ACTIVE_RESERVATION_STATUSES);

        for (const table of tables) {
            const res = reservations.find(r => r.tableId === table.id && activeStatuses.has(r.status));

            if (res) map.set(table.id, res);
        }

        return map;
    }, [reservations, tables]);
    const roomWidth = floorMapData?.canvasWidth ?? ROOM_WIDTH;
    const roomHeight = floorMapData?.canvasHeight ?? ROOM_HEIGHT;
    const floorBgColor = floorMapData?.backgroundColor ?? '#333333';
    const gridStep = floorMapData?.gridStep ?? DEFAULT_GRID_STEP;



    // ── Stats — uses derived status from reservations, not table doc ──
    // Counts only canvas-visible tables (positioned within the floor map's
    // canvas bounds) so the stats bar matches the Floor Plan tab and the
    // dashboard LIVE STATUS card; off-canvas/unplaced tables stay visible in
    // the list below (assignment inventory is unfiltered).
    const stats = useMemo(() => {
        if (!tables) return {total: 0, available: 0, occupied: 0, reserved: 0};

        const canvasTables = getOnFloorMapTables(tables, floorMapData?.canvasWidth ?? 0, floorMapData?.canvasHeight ?? 0);
        let available = 0;
        let occupied = 0;
        let reserved = 0;

        for (const table of canvasTables) {
            const derived = tableStatusOverride[table.id];

            if (derived === 'reserved') {
                reserved++;
            } else if (derived === 'occupied') {
                occupied++;
            } else {
                available++;
            }
        }

        return {
            total: canvasTables.length,
            available,
            occupied,
            reserved,
        };
    }, [tables, tableStatusOverride, floorMapData]);

    // ── UI state ──
    const [activeFilter, setActiveFilter] = useState<string>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
    // Page-local presentation state for the Table List tab only.
    const [page, setPage] = useState(1);
    const [sortAnchorEl, setSortAnchorEl] = useState<HTMLElement | null>(null);

    const isLoading = eventLoading || floorMapLoading || tablesLoading;
    const hasFloorMap = Boolean(floorMapSnapshotId);

    // ── Tab state ──
    const [tabValue, setTabValue] = useState<'list' | 'floor'>('list');
    const [selectedTableId, setSelectedTableId] = useState<string | undefined>(undefined);

    // ── Floor canvas state ──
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
        scale,
        position,
        handleWheel,
        handleDragEnd,
        handleDragStart,
        isDragging,
        zoomIn,
        zoomOut,
        fitToScreen,
        relativeZoom,
        transformRef,
        commitTransform,
    } = useCanvasZoom(stageRef, panBoundsConfig, containerSize, roomWidth, roomHeight, true);

    // ── Reservation dialog state ──
    const [selectedReservationTable, setSelectedReservationTable] = useState<{
        id: string;
        label: string;
        existingReservation?: Reservation;
    } | null>(null);

    // ── Reservation detail modal state ──
    // Check In from the details modal is the same `reservations` UPDATE write
    // `EventFloorPage` performs, through the same hook.
    const checkInMutation = useUpdateReservation();

    // Held as an ID, not a snapshot: the modal must reflect the LIVE reservation
    // (EventFloorPage derives it from the route + query every render), otherwise
    // a status change made from inside the modal — Check In — would leave the
    // open modal showing the pre-write status until it is closed and reopened.
    const [selectedDetailReservationId, setSelectedDetailReservationId] = useState<string | null>(null);

    const handleTableClick = useCallback(
        (tableId: string) => {
            const tableLabel = tables?.find(t => t.id === tableId)?.label ?? tableId;
            const tableReservations = (reservations ?? []).filter((r) => r.tableId === tableId);
            // Prefer the ACTIVE reservation: a table can also carry stale
            // completed/cancelled docs, and those do not make the table busy —
            // `tableStatusOverride` (used by every other part of this page)
            // ignores them too.
            const activeReservation = tableReservations.find((r) => ACTIVE_RESERVATION_STATUSES.includes(r.status));
            const existing = activeReservation ?? tableReservations[0];

            // ── Reserved / occupied: the shared READ view, for EVERY role ──
            // Mirrors EventFloorPage's `details` suffix exactly (the same shared
            // ReservationDetailModal), because a table click must never push a
            // host straight into a form — editing is reached from INSIDE the
            // modal. `onEdit` / `onCheckIn` are supplied only to a holder of
            // `reservations` UPDATE (see the render site), so a read-only viewer
            // gets a genuinely view-only modal rather than dead buttons.
            if (activeReservation) {
                // Deliberately NOT a toggle (matching EventFloorPage: the same
                // rule, same reason — a click that opens the shared detail modal
                // must never leave the table un-highlighted). Re-clicking the SAME
                // reserved table re-sets the identical reservation id, so nothing
                // re-renders or closes, and a toggle here would clear the
                // highlight while the modal stayed open: a modal for a table with
                // no highlight behind it.
                setSelectedTableId(tableId);
                setSelectedDetailReservationId(activeReservation.id);

                return;
            }

            // ── Free table: CREATE opens the create form ──
            // A table with no active reservation has nothing to show in a read
            // view, so the only meaningful outcome is the create form — which
            // needs `reservations` CREATE. With neither write bit the click is a
            // complete no-op: no dialog, no form, no navigation, and the
            // selection is left exactly as it was rather than being toggled by a
            // click that leads nowhere.
            if (!canCreateReservation && !canUpdateReservation) return;

            setSelectedTableId((prev) => prev === tableId ? undefined : tableId);
            // Structural, not incidental: this branch is the only other way the
            // form can open, so clearing the detail id here is what makes "at most
            // one dialog open" a property of the page rather than of Firestore
            // never handing back a deleted id.
            setSelectedDetailReservationId(null);
            setSelectedReservationTable({
                id: tableId,
                label: tableLabel,
                existingReservation: existing,
            });
        },
        [tables, reservations, canCreateReservation, canUpdateReservation]
    );

    // This route is gated on `tables` READ, but the reservation dialog it opens
    // is a RESERVATION write. A viewer without the matching bit therefore gets
    // the dialog in read-only mode instead of an editable form whose Save the
    // rules would refuse: an existing reservation needs UPDATE, a new one CREATE.
    //
    // Still reachable after a reserved table moved to the details modal: the
    // FREE-table branch passes `existingReservation = tableReservations[0]`, so a
    // table carrying only a stale completed/cancelled doc opens the form in EDIT
    // mode for that doc. An operator holding UPDATE but not CREATE lands here
    // with `readOnly` — the create form and the edit form need different bits.
    // It is also the mid-dialog revocation guard (the dialog's own delete-confirm
    // defence-in-depth relies on the page flipping `readOnly` while it is open).
    //
    // READ POLICY (deliberate, do not "fix" by gating reads): the `reservations`
    // bits are checked HERE, in the app — they gate WRITES only. No `get`/`list`
    // clause in `.config/firebase/firestore.rules` is mask-gated, so this page's
    // reservation read (and the guest names behind it) is org-scoped and ungated
    // BY DESIGN. A role with `reservations: 0` still sees the tables page and
    // its guest PII; what the bits remove are the write affordances. Adding a
    // mask gate to `get`/`list` is a product/security-policy decision, not a bug
    // fix — see `.ai/context/known-issues.md`.
    const isFormReadOnly = selectedReservationTable !== null
        && !(selectedReservationTable.existingReservation ? canUpdateReservation : canCreateReservation);

    const handleReservationDialogClose = useCallback(() => {
        setSelectedReservationTable(null);
        // Same "at most one dialog open" invariant as the free-table branch. Both
        // form-opening paths already clear the detail id, so this is defensive
        // symmetry rather than an independently reachable state.
        setSelectedDetailReservationId(null);
    }, []);

    // The open modal's reservation, resolved from the LIVE query data by id (see
    // the `selectedDetailReservationId` state) so a Check In performed from inside
    // the modal is reflected in the still-open details view.
    const detailReservation: Reservation | null = useMemo(
        () => (selectedDetailReservationId
            ? reservations?.find((r) => r.id === selectedDetailReservationId) ?? null
            : null),
        [selectedDetailReservationId, reservations]
    );

    const detailDisplayData: ReservationDisplayData | null = useMemo(
        () => detailReservation
            ? buildReservationDisplayData(detailReservation, detailGuestLookup, userLookup, tableLookup)
            : null,
        [detailReservation, detailGuestLookup, userLookup, tableLookup]
    );

    // Close ONLY the modal — the table selection on this page is local state,
    // not URL-driven (there is no `:tableId` route segment to leave), so there
    // is nothing to navigate back to.
    const handleDetailModalClose = useCallback(() => {
        setSelectedDetailReservationId(null);
    }, []);

    // EventFloorPage sequences detail → edit → back as a URL change
    // (`…/tables/:id/details` → `…/tables/:id/edit` → plain floor path); the
    // highlight behind it is preserved by `?highlight=` on the way back. This
    // page is not URL-driven for the table, so the same sequence is expressed as
    // local state: close the read view, open the form on the SAME reservation,
    // and leave `selectedTableId` untouched so the table stays highlighted.
    // Closing the form afterwards returns the operator to the bare floor plan —
    // the modal is NOT reopened, mirroring the plain-floor landing.
    const handleDetailModalEdit = useCallback(() => {
        const reservation = detailReservation;

        if (!reservation) return;

        // Fall back to the table the modal was opened for. `detailReservation`
        // is resolved from the LIVE query, so another operator can detach the
        // reservation from its table (`status → waiting` nulls `tableId`) while
        // the modal is open — and the modal renders Edit regardless of `tableId`.
        // Bailing there would leave that button dead, the one outcome this
        // change's own invariant forbids, so the form opens on the table the
        // operator actually clicked instead.
        const tableId = reservation.tableId ?? selectedTableId;

        if (!tableId) return;

        setSelectedDetailReservationId(null);
        setSelectedReservationTable({
            id: tableId,
            label: tableLookup.get(tableId) ?? tableId,
            existingReservation: reservation,
        });
    }, [detailReservation, tableLookup, selectedTableId]);

    const handleCheckIn = useCallback(
        (reservationId: string) => {
            // Close the modal only when the write succeeds — closing up front
            // would hide a failed check-in (offline/permission/quota) as success.
            // Same rule, same reason as EventFloorPage's handleCheckIn.
            checkInMutation.mutate(
                {reservationId, data: {status: 'checked_in'}},
                {onSuccess: () => setSelectedDetailReservationId(null)}
            );
        },
        [checkInMutation]
    );

    const handleTableCardClick = useCallback((tableId: string) => {
        setTabValue('floor');
        setSelectedTableId(tableId);
    }, []);

    const handleCanvasClick = useCallback(() => {
        setSelectedTableId(undefined);
    }, []);

    const organizationId = event?.organizationId ?? '';
    const venueId = event?.venueId ?? '';

    // ── Filter + Sort — uses derived status from reservations, not table doc status ──
    const filteredTables = useMemo(() => {
        if (!tables) return [];
        let result = [...tables];

        result = result.filter(t => {
            const derived = tableStatusOverride[t.id];

            if (activeFilter === 'all') return true;

            if (activeFilter === 'available') return !derived;

            if (activeFilter === 'reserved') return derived === 'reserved';

            if (activeFilter === 'occupied') return derived === 'occupied';

            return false;
        });

        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            result = result.filter(table => {
                const res = tableReservationMap.get(table.id);

                if (!res) return false;

                const guestName = guestLookup.get(res.guestId) ?? 'Unknown';

                return guestName.toLowerCase().includes(q);
            });
        }

        return result.sort((a, b) => a.label.localeCompare(b.label, undefined, {numeric: true}));
    }, [tables, activeFilter, searchQuery, tableStatusOverride, tableReservationMap, guestLookup]);

    const totalPages = Math.max(1, Math.ceil(filteredTables.length / PAGE_SIZE));

    // Clamp during render, not in an effect: the previous page's cards must not
    // flash empty when a filter/search change removes the current page.
    const safePage = Math.min(page, totalPages);

    const pagedTables = filteredTables.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

    // ── Handlers ──
    const handleBack = useCallback(() => navigate('/operations/tables'), [navigate]);

    const handleSearchChange = useCallback((nextValue: string) => {
        setSearchQuery(nextValue);
        setPage(1);
    }, []);

    const handleFilterClick = useCallback((filter: string) => {
        setActiveFilter(prev => prev === filter ? 'all' : filter);
        setPage(1);
    }, []);

    const handleViewModeChange = useCallback((_event: React.MouseEvent<HTMLElement>, val: 'grid' | 'list' | null) => {
        if (val) {
            setViewMode(val);
            setPage(1);
        }
    }, []);

    const handleSortClick = useCallback((e: React.MouseEvent<HTMLElement>) => {
        setSortAnchorEl(e.currentTarget);
    }, []);

    const handleSortClose = useCallback(() => {
        setSortAnchorEl(null);
    }, []);

    // ── Mobile bottom nav shared render ──
    const renderMobileNav = useCallback(() => (
        <MobileBottomNav
            value='overview'
            isMenuActive={isDrawerOpen}
            onChange={(newValue) => {
                if (newValue === 'menu') {
                    toggleDrawer();
                } else {
                    closeDrawer();

                    if (newValue === 'events') { navigate('/operations/events'); }
                    else if (newValue === 'reservations') { navigate('/operations/reservations'); }
                    else { navigate('/dashboard'); }
                }
            }}
        />
    ), [navigate, toggleDrawer, closeDrawer, isDrawerOpen]);

    const zoomControls = (
        <Box sx={{display: 'flex', alignItems: 'center', gap: {xs: 0.5, sm: 0.75}}}>
            {/* Group A: Zoom pill */}
            <Box sx={{display: 'flex', alignItems: 'center', gap: 0.25, bgcolor: 'background.paper', borderRadius: {xs: 1.5, sm: 2}, border: '1px solid', borderColor: 'borderPrimary', px: {xs: 0.5, sm: 0.75}}}>
                <IconButton size='small' onClick={zoomOut} sx={{color: 'text.secondary', p: 0.25}}>
                    <RemoveOutlined sx={{fontSize: {xs: 14, sm: 18}}} />
                </IconButton>
                <Typography sx={{fontSize: {xs: '0.625rem', sm: '0.75rem'}, minWidth: {xs: 28, sm: 35}, textAlign: 'center', color: 'text.secondary', fontWeight: 600, fontFeatureSettings: '"tnum"'}}>
                    {relativeZoom}%
                </Typography>
                <IconButton size='small' onClick={zoomIn} sx={{color: 'text.secondary', p: 0.25}}>
                    <AddOutlined sx={{fontSize: {xs: 14, sm: 18}}} />
                </IconButton>
            </Box>
            {/* Group B: Recenter button */}
            <IconButton size='small' onClick={fitToScreen} sx={{bgcolor: 'background.paper', borderRadius: {xs: 1.5, sm: 2}, border: '1px solid', borderColor: 'borderPrimary', color: 'text.secondary', p: {xs: 0.5, sm: 0.5}}}>
                <CenterFocusStrongOutlined sx={{fontSize: {xs: 14, sm: 18}}} />
            </IconButton>
        </Box>
    );

    // ── Render: Error state ──
    if (eventError && !eventLoading) {
        return (
            <Box sx={{
                minHeight: '100vh',
                background: 'radial-gradient(ellipse at 50% 0%, rgba(91, 140, 255, 0.03) 0%, transparent 60%)',
            }}>
                <Container maxWidth='lg' sx={{py: {xs: 3, md: 4}}}>
                    <Box sx={{
                        display: 'flex', flexDirection: 'column', alignItems: 'center',
                        justifyContent: 'center', minHeight: '60vh', gap: 2, textAlign: 'center',
                    }}>
                        <Typography variant='h5' sx={{fontWeight: 600, color: 'text.primary'}}>Event not found</Typography>
                        <Typography variant='body2' color='text.secondary'>
                            This event may have been deleted or you don&apos;t have access.
                        </Typography>
                        <Button variant='contained' onClick={handleBack}>Back to Events</Button>
                    </Box>
                </Container>
                {isMobile && renderMobileNav()}
            </Box>
        );
    }

    // ── Loading state: header + divider + spinner, nothing else ──
    if (isLoading) {
        return (
            <Box sx={{
                display: 'flex', flexDirection: 'column',
                height: {xs: ['100vh', 'calc(100dvh)'], sm: ['100vh', '100dvh']},
                overflow: 'hidden',
                background: 'radial-gradient(ellipse at 50% 0%, rgba(91, 140, 255, 0.03) 0%, transparent 60%)',
            }}>
                <Box sx={{
                    display: 'flex', flexDirection: 'column',
                    height: {xs: NAV_CONTENT_HEIGHT_XS, sm: ['100vh', '100dvh']},
                    overflow: 'hidden',
                }}>
                    <Box sx={{flexShrink: 0, overflow: 'visible'}}>
                        <Container maxWidth='lg' sx={[{pt: {xs: 2, md: 3}}, {pt: {xs: 'calc(16px + env(safe-area-inset-top))', md: 3}}]}>
                            <Box sx={{display: 'flex', alignItems: 'center', mb: '5px', gap: 1}}>
                                <IconButton onClick={handleBack} sx={{color: 'text.secondary'}}>
                                    <ArrowBackRounded />
                                </IconButton>
                                <Typography variant='h4' sx={{fontWeight: 700, fontSize: {xs: '1.35rem', md: '1.75rem'}, flex: 1}}>
                                    {event?.name || 'Tables Management'}
                                </Typography>
                                <IconButton onClick={toggleDrawer} sx={{display: {xs: 'none', md: 'inline-flex'}, color: 'text.secondary'}}>
                                    <MenuOutlined />
                                </IconButton>
                            </Box>
                            <Typography variant='body1' sx={{mb: '5px', color: 'rgba(255, 255, 255, 0.25)'}}>
                                View, manage and organize all your tables.
                            </Typography>
                            <Divider sx={{mb: '10px', borderColor: 'rgba(255, 255, 255, 0.08)'}} />
                        </Container>
                    </Box>
                    <LoadingSpinner />
                </Box>
                {isMobile && renderMobileNav()}
            </Box>
        );
    }

    return (
        <Box sx={{
            display: 'flex', flexDirection: 'column',
            height: {xs: ['100vh', 'calc(100dvh)'], sm: ['100vh', '100dvh']},
            overflow: 'hidden',
            background: 'radial-gradient(ellipse at 50% 0%, rgba(91, 140, 255, 0.03) 0%, transparent 60%)',
        }}>
            {/* Content area — subtracts bottom nav height on mobile */}
            <Box sx={{
                display: 'flex', flexDirection: 'column',
                height: {xs: NAV_CONTENT_HEIGHT_XS, sm: ['100vh', '100dvh']},
                overflow: 'hidden',
            }}>
                {/* ── Fixed header section ── */}
                <Box sx={{flexShrink: 0, overflow: 'visible'}}>
                    <Container maxWidth='lg' sx={[{pt: {xs: 2, md: 3}}, {pt: {xs: 'calc(16px + env(safe-area-inset-top))', md: 3}}]}>
                        {/* Header */}
                        <Box sx={{display: 'flex', alignItems: 'center', mb: '5px', gap: 1}}>
                            <IconButton onClick={handleBack} sx={{color: 'text.secondary'}}>
                                <ArrowBackRounded />
                            </IconButton>
                            <Typography variant='h4' sx={{fontWeight: 700, fontSize: {xs: '1.35rem', md: '1.75rem'}, flex: 1}}>
                                {event?.name || 'Tables Management'}
                            </Typography>
                            <IconButton onClick={toggleDrawer} sx={{display: {xs: 'none', md: 'inline-flex'}, color: 'text.secondary'}}>
                                <MenuOutlined />
                            </IconButton>
                        </Box>
                        <Typography variant='body1' sx={{mb: '5px', color: 'rgba(255, 255, 255, 0.25)'}}>
                            View, manage and organize all your tables.
                        </Typography>
                        <Divider sx={{mb: '10px', borderColor: 'rgba(255, 255, 255, 0.08)'}} />
                    </Container>
                    {/* Tabs + chips + zoom toolbar */}
                    <Container maxWidth='lg'>
                        <Box sx={{mb: 1.25}}>
                            {/* Desktop: Tabs + Chips + Zoom inline, chips+zoom on right */}
                            <Box sx={{display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: {xs: 1, sm: 1.5}}}>
                                <Tabs                                    value={tabValue}
                                    onChange={(_e, val) => setTabValue(val)}
                                    sx={{
                                        '& .MuiTab-root': {
                                            textTransform: 'none',
                                            fontWeight: 600,
                                            fontSize: '0.85rem',
                                            minHeight: 36,
                                            py: 0.5,
                                            px: 2,
                                            color: 'text.secondary',
                                            '&.Mui-selected': {color: '#5B8CFF'},
                                        },
                                        '& .MuiTabs-indicator': {backgroundColor: '#5B8CFF'},
                                    }}
                                >
                                    <Tab value='list' label='Table List' icon={<TableBarOutlined sx={{fontSize: 18}} />} iconPosition='start' />
                                    <Tab value='floor' label='Floor Plan' icon={<MapOutlined sx={{fontSize: 18}} />} iconPosition='start' />
                                </Tabs>

                                {/* Zoom — desktop: inline with tabs, right side */}
                                {tabValue === 'floor' && (
                                    <Box sx={{display: {xs: 'none', sm: 'flex'}, alignItems: 'center', gap: 1.5, ml: 'auto'}}>
                                        {zoomControls}
                                    </Box>
                                )}
                            </Box>

                            {/* Zoom — mobile: right-aligned */}
                            {tabValue === 'floor' && (
                                <Box sx={{display: {xs: 'flex', sm: 'none'}, justifyContent: 'flex-end', mt: 0.5}}>
                                    {zoomControls}
                                </Box>
                            )}
                        </Box>
                    </Container>
                    {/* ── Table List Tab: Fixed header content ── */}
                    {tabValue === 'list' && (
                        <Container maxWidth='lg'>
                            {/* Search & Toolbar */}
                            <Box sx={{display: 'flex', alignItems: 'center', gap: 1.5, mb: 2.5}}>
                                <TextField
                                    fullWidth
                                    size='small'
                                    placeholder='Search guests...'
                                    value={searchQuery}
                                    onChange={(e) => handleSearchChange(e.target.value)}
                                    sx={(theme: Theme) => ({
                                        '& .MuiOutlinedInput-root': {
                                            height: {xs: '44px', md: '42px'},
                                            borderRadius: '14px',
                                            backgroundColor: theme.palette.backgroundInput,
                                            '& fieldset': {borderColor: theme.palette.borderPrimary},
                                            '&:hover fieldset': {borderColor: theme.palette.borderLight},
                                            '&.Mui-focused fieldset': {borderColor: theme.palette.borderFocus},
                                        },
                                        '& .MuiInputBase-input': {
                                            color: theme.palette.text.primary,
                                            fontSize: '14px',
                                            '&::placeholder': {color: theme.palette.textMuted, opacity: 1},
                                        },
                                        '& input:-webkit-autofill': {
                                            WebkitBoxShadow: `0 0 0 30px ${theme.palette.backgroundInput} inset !important`,
                                            WebkitTextFillColor: `${theme.palette.text.primary} !important`,
                                        },
                                    })}
                                    slotProps={{
                                        input: {
                                            startAdornment: (
                                                <InputAdornment position='start'>
                                                    <SearchRounded sx={(theme: Theme) => ({fontSize: '18px', color: theme.palette.textMuted, mr: 1.5})} />
                                                </InputAdornment>
                                            ),
                                            endAdornment: renderClearSearchAdornment(searchQuery, handleSearchChange, theme),
                                        },
                                    }}
                                />
                                {/* View switch */}
                                <ToggleButtonGroup
                                    value={viewMode}
                                    exclusive
                                    onChange={handleViewModeChange}
                                    size='small'
                                    sx={{
                                        '& .MuiToggleButton-root': {
                                            border: '1px solid', borderColor: 'borderPrimary',
                                            bgcolor: 'backgroundSurface',
                                            color: 'text.disabled',
                                            px: 1.25, py: 0.8,
                                            borderRadius: '8px !important',
                                            '&.Mui-selected': {
                                                bgcolor: '#5B8CFF',
                                                color: '#fff',
                                                '&:hover': {bgcolor: '#4A7AE8'},
                                            },
                                            '&:hover': {bgcolor: 'rgba(255,255,255,0.04)'},
                                            '&:not(:first-of-type)': {ml: 0.5},
                                        },
                                    }}
                                >
                                    <ToggleButton value='grid' aria-label='grid view'>
                                        <GridViewOutlined sx={{fontSize: 18}} />
                                    </ToggleButton>
                                    <ToggleButton value='list' aria-label='list view'>
                                        <ViewListOutlined sx={{fontSize: 18}} />
                                    </ToggleButton>
                                </ToggleButtonGroup>
                            </Box>

                            {/* Statistics Cards */}
                            {tables && (
                                <Box sx={{display: 'flex', gap: {xs: 0.5, sm: 1.5}, mb: 2.5, justifyContent: 'center'}}>
                                    <StatCard
                                        icon='table' value={stats.total} title='Total Tables' subtitle='On a floor plan'
                                        color='#5B8CFF' glowColor='rgba(91, 140, 255, 0.3)'
                                        isActive={activeFilter === 'all'} onClick={() => handleFilterClick('all')}
                                    />
                                    <StatCard
                                        icon='table' value={stats.available} title='Available' subtitle='Ready for guests'
                                        color='#4CAF50' glowColor='rgba(76, 175, 80, 0.3)'
                                        isActive={activeFilter === 'available'} onClick={() => handleFilterClick('available')}
                                    />
                                    <StatCard
                                        icon='calendar' value={stats.reserved} title='Reserved' subtitle='Upcoming bookings'
                                        color='#2196F3' glowColor='rgba(33, 150, 243, 0.3)'
                                        isActive={activeFilter === 'reserved'} onClick={() => handleFilterClick('reserved')}
                                    />
                                    <StatCard
                                        icon='people' value={stats.occupied} title='Occupied' subtitle='Currently in use'
                                        color='#FF9800' glowColor='rgba(255, 152, 0, 0.3)'
                                        isActive={activeFilter === 'occupied'} onClick={() => handleFilterClick('occupied')}
                                    />
                                </Box>
                            )}

                            {/* Tables Section Title + Sort */}
                            {hasFloorMap && tables && tables.length > 0 && (
                                <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5}}>
                                    <Typography sx={{fontWeight: 700, fontSize: '1rem', color: 'text.primary'}}>
                                        All Tables ({filteredTables.length})
                                    </Typography>
                                    <Button onClick={handleSortClick} endIcon={<ChevronRight />}
                                        sx={{textTransform: 'none', color: 'text.disabled', fontSize: '0.78rem', fontWeight: 500}}>
                                        Sort by: Table Number
                                    </Button>
                                    <Menu
                                        anchorEl={sortAnchorEl}
                                        open={Boolean(sortAnchorEl)}
                                        onClose={handleSortClose}
                                        slotProps={{paper: {sx: {bgcolor: 'backgroundSurface', border: '1px solid', borderColor: 'borderPrimary', borderRadius: 2, minWidth: 160}}}}
                                    >
                                        {['Table Number', 'Status', 'Capacity'].map(opt => (
                                            <MenuItem key={opt} onClick={handleSortClose} sx={{py: 1}}>
                                                <Typography variant='body2'>{opt}</Typography>
                                            </MenuItem>
                                        ))}
                                    </Menu>
                                </Box>
                            )}
                        </Container>
                    )}
                </Box>

                {/* ── Table List Tab: Scrollable content ──
                    No inner nav-lift padding here: the parent content area
                    already reserves nav clearance via NAV_CONTENT_HEIGHT_XS
                    (100vh/100dvh minus bottom-nav height). Adding pb would
                    double-reserve and leave dead space under the last card. */}
                {tabValue === 'list' && (
                    <Box sx={{flex: 1, overflowY: 'auto'}}>
                        <Container maxWidth='lg' sx={{pb: {xs: 2, md: 3}}}>
                            {/* No Floor Map State */}
                            {!hasFloorMap && (
                                <Box sx={{textAlign: 'center', py: 8}}>
                                    <TableBarOutlined sx={{fontSize: 64, color: 'text.disabled', opacity: 0.4, mb: 1.5}} />
                                    <Typography variant='h6' sx={{color: 'text.primary', fontWeight: 600, mb: 0.5}}>
                                        No Floor Map Assigned
                                    </Typography>
                                    <Typography variant='body2' sx={{color: 'text.disabled', maxWidth: 360, mx: 'auto'}}>
                                        This event doesn&apos;t have a floor map yet. Assign it via event form to see the tables.
                                    </Typography>
                                </Box>
                            )}

                            {/* No Tables on Floor Map */}
                            {hasFloorMap && tables && tables.length === 0 && (
                                <Box sx={{textAlign: 'center', py: 8}}>
                                    <TableBarOutlined sx={{fontSize: 64, color: 'text.disabled', opacity: 0.4, mb: 1.5}} />
                                    <Typography variant='h6' sx={{color: 'text.primary', fontWeight: 600, mb: 0.5}}>
                                        No Tables Found
                                    </Typography>
                                    <Typography variant='body2' sx={{color: 'text.disabled', maxWidth: 360, mx: 'auto'}}>
                                        No tables were added to this floor map. Add tables to the floor map from the venue editor and they will appear here.
                                    </Typography>
                                </Box>
                            )}

                            {/* Tables Section — Cards only */}
                            {hasFloorMap && tables && tables.length > 0 && (
                                <>
                                    {filteredTables.length === 0 ? (
                                        <Box sx={{textAlign: 'center', py: 8}}>
                                            <TableBarOutlined sx={{fontSize: 48, color: 'text.disabled', opacity: 0.4, mb: 1}} />
                                            <Typography variant='h6' sx={{color: 'text.secondary', mb: 0.5}}>
                                                {tables.length === 0 ? 'No tables found' : 'No tables match the filter'}
                                            </Typography>
                                            <Typography variant='body2' sx={{color: 'text.disabled'}}>
                                                {tables.length === 0
                                                    ? 'Add tables to the floor map first.'
                                                    : 'Try adjusting the search or tab filter.'}
                                            </Typography>
                                        </Box>
                                    ) : viewMode === 'grid' ? (
                                        <Box sx={{display: 'grid', gridTemplateColumns: {xs: '1fr', sm: '1fr 1fr'}, gap: 1.5, mt: 0.375}}>
                                            {pagedTables.map(table => {
                                                const res = tableReservationMap.get(table.id);

                                                return (
                                                    <TableCard key={table.id} table={table} eventId={eventId} floorMapSnapshotId={floorMapSnapshotId} showMenu={false} onCardClick={handleTableCardClick} statusOverride={tableStatusOverride[table.id]} reservation={res} guestName={res ? guestLookup.get(res.guestId) : undefined} />
                                                );
                                            })}
                                        </Box>
                                    ) : (
                                        <Stack spacing={1.5} sx={{mt: 0.375}}>
                                            {pagedTables.map(table => {
                                                const res = tableReservationMap.get(table.id);

                                                return (
                                                    <TableCard key={table.id} table={table} eventId={eventId} floorMapSnapshotId={floorMapSnapshotId} showMenu={false} onCardClick={handleTableCardClick} statusOverride={tableStatusOverride[table.id]} reservation={res} guestName={res ? guestLookup.get(res.guestId) : undefined} />
                                                );
                                            })}
                                        </Stack>
                                    )}
                                    {totalPages > 1 ? (
                                        <Box sx={{display: 'flex', justifyContent: 'center', mt: 2}}>
                                            <Pagination
                                                size='small'
                                                shape='rounded'
                                                count={totalPages}
                                                page={safePage}
                                                onChange={(_event, newPage) => setPage(newPage)}
                                                aria-label='Event tables pagination'
                                                sx={{
                                                    '& .MuiPaginationItem-page, & .MuiPaginationItem-previousNext': {
                                                        minWidth: {xs: 44, sm: 26},
                                                        minHeight: {xs: 44, sm: 'auto'},
                                                    },
                                                }}
                                            />
                                        </Box>
                                    ) : null}
                                </>
                            )}
                        </Container>
                    </Box>
                )}

                {/* ── Floor Plan Tab ── */}
                {tabValue === 'floor' && (
                    <Box sx={{flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minHeight: 0}}>
                        {/* Loading state — secondary (floorMapDataLoading after page loaded) */}
                        {floorMapDataLoading && (
                            <LoadingSpinner />
                        )}

                        {/* No floor map */}
                        {!floorMapDataLoading && !floorMapId && (
                            <Box sx={{textAlign: 'center', py: 8, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center'}}>
                                <TableBarOutlined sx={{fontSize: 64, color: 'text.disabled', opacity: 0.4, mb: 1.5}} />
                                <Typography variant='h6' sx={{color: 'text.primary', fontWeight: 600, mb: 0.5}}>
                                    No Floor Map Assigned
                                </Typography>
                                <Typography variant='body2' sx={{color: 'text.disabled', maxWidth: 360, mx: 'auto'}}>
                                    This event doesn&apos;t have a floor map yet.
                                </Typography>
                            </Box>
                        )}

                        {/* Floor canvas — fills remaining space */}
                        {!floorMapDataLoading && floorMapId && (
                            <Box
                                ref={containerSize.ref}
                                sx={{
                                    flex: 1,
                                    position: 'relative',
                                    overflow: 'hidden',
                                }}
                            >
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
                                    onCanvasClick={handleCanvasClick}
                                    panBoundsConfig={panBoundsConfig}
                                    transformRef={transformRef}
                                    commitTransform={commitTransform}
                                    tableStatusOverride={tableStatusOverride}
                                />
                            </Box>
                        )}

                        {/* Reservation dialog */}
                        {selectedReservationTable && (
                            <ReservationFormDialog
                                open={!!selectedReservationTable}
                                onClose={handleReservationDialogClose}
                                tableLabel={selectedReservationTable.label}
                                tableId={selectedReservationTable.id}
                                eventId={eventId ?? ''}
                                venueId={venueId}
                                organizationId={organizationId}
                                existingReservation={selectedReservationTable.existingReservation}
                                readOnly={isFormReadOnly}
                            />
                        )}

                        {/* Reservation details — the READ view every role gets for a
                            reserved/occupied table (same modal, same props and gating
                            as EventFloorPage's `/details`). `onEdit` / `onCheckIn` are
                            supplied ONLY to a holder of `reservations` UPDATE; with
                            them withheld the modal removes the buttons rather than
                            rendering dead ones. `onEdit` opens the form on THIS page
                            (local state, not a route change) because the table
                            selection here is not URL-driven.
                            `hideFloorPlanAction` hides the assign / view-on-floor
                            action, which navigates to UPDATE-gated routes. */}
                        <ReservationDetailModal
                            open={detailDisplayData !== null}
                            reservation={detailDisplayData}
                            onClose={handleDetailModalClose}
                            isCheckInPending={checkInMutation.isPending}
                            hideFloorPlanAction
                            onEdit={canUpdateReservation ? handleDetailModalEdit : undefined}
                            onCheckIn={canUpdateReservation ? handleCheckIn : undefined}
                        />
                    </Box>
                )}
            </Box>

            {/* Mobile bottom navigation */}
            {isMobile && renderMobileNav()}
        </Box>
    );
}

export default EventAllTablesPage;
