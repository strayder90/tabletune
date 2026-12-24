import {useEffect, useMemo, useState} from 'react';
import {Box, Button, Chip, Container, Dialog, DialogActions, DialogContent, DialogTitle, Divider, IconButton, Stack, Tooltip, Typography} from '@mui/material';
import type {Theme} from '@mui/material/styles';
import {CalendarMonthOutlined, ChevronLeft, ChevronRight, Close} from '@mui/icons-material';
import {DatePicker} from '@mui/x-date-pickers/DatePicker';
import dayjs from 'dayjs';
import {Link, useLocation, useNavigate, useParams} from 'react-router-dom';

import AppBanner from '@modules/app/components/AppBanner';
import BannerLinkButton from '@modules/app/components/BannerLinkButton';
import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useVenue} from '@/hooks/venues.hooks';
import {useActiveFloorMap, useFloorMap} from '@/hooks/floorMaps.hooks';
import {useTablesByFloorMap} from '@/hooks/tables.hooks';
import {useScheduleReservations, useUpdateServiceReservation} from '@/hooks/reservations.hooks';
import {useGuestsByOrganization} from '@/hooks/guests.hooks';
import {useUsersByOrganization} from '@/hooks/users.hooks';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {PermissionAction} from '@/utils/permission';
import {FloorLevelSwitch} from '@/components/FloorLevelSwitch';
import {floorAtLevel, tablesAtLevel} from '@/utils/floorLevels';
import {useOperationalFloorLevel} from '@modules/floorEditor/hooks/useOperationalFloorLevel';
import {dialogPaperSx, dialogSlotProps} from '@constants';
import {compactPickerSlotProps} from '@utils/mui/compactPickerSlotProps';
import {getVenueServiceDate, instantToVenueParts, resolveVenueTimeZone} from '@/utils/venue-time';
import type {ReservationStatus, TableStatus} from '@/types/firestore';
import {ACTIVE_RESERVATION_STATUSES, bookingInterval, bookingsConflict, type TableBookingInterval} from '@/services/reservation-availability';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import SuccessBanner from '@modules/app/components/SuccessBanner';
import ErrorBanner, {TABLE_CONFLICT_MESSAGE} from '@modules/app/components/ErrorBanner';
import PageInfoBanner from '@modules/app/components/PageInfoBanner';
import {useMobileNavHandler} from '@modules/dashboard/hooks/useMobileNavHandler';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import FloorPlanPageShell from '@modules/floorEditor/components/FloorPlanPageShell';
import FloorPlanPageHeader from '@modules/floorEditor/components/FloorPlanPageHeader';
import FloorPlanNotice from '@modules/floorEditor/components/FloorPlanNotice';
import FloorCanvas from '@modules/floorEditor/components/FloorCanvas';
import FloorLoader from '@modules/floorEditor/components/FloorLoader';
import {useFloorMapViewport} from '@modules/floorEditor/hooks/useFloorMapViewport';
import {ROOM_WIDTH, ROOM_HEIGHT} from '@modules/floorEditor/utils/gridUtils';
import {DEFAULT_GRID_STEP} from '@modules/floorEditor/utils/snapUtils';
import {deriveTableStatusMap} from '@modules/floorEditor/utils/tableUtils';
import {guestDisplayName} from '@modules/reservations/schedule/utils/scheduleData';
import RestaurantBookingDialog from '@modules/reservations/schedule/components/RestaurantBookingDialog';
import ReservationDetailModal from '@modules/reservations/components/ReservationDetailModal';
import {buildReservationDisplayData} from '@modules/reservations/types';
import type {RestaurantExistingAssignment, RestaurantTableAssignment} from '@modules/reservations/schedule/types';
import AssignTableConfirmation from '@modules/reservations/components/AssignTableConfirmation';
import CheckInReservationConfirmation from '@modules/reservations/components/CheckInReservationConfirmation';
import {shiftScheduleDate} from '@modules/reservations/schedule/utils/scheduleLayout';

function RestaurantFloorPage() {
    const {floorId, tableId, reservationId} = useParams<{floorId?: string; tableId?: string; reservationId?: string}>();
    const navigate = useNavigate();
    const location = useLocation();
    const routeState = location.state as {restaurantAssignment?: RestaurantTableAssignment; restaurantExistingAssignment?: RestaurantExistingAssignment;
        fromRestaurantSchedule?: boolean; fromRestaurantList?: boolean; restaurantCheckInReservationId?: string} | null;
    const assignment = routeState?.restaurantAssignment;
    const existing = routeState?.restaurantExistingAssignment;
    const action = location.pathname.split('/').at(-1);
    const active = useActiveVenue();
    const venue = useVenue(active.id);
    const activeFloor = useActiveFloorMap(active.id, active.organizationId);
    const requestedFloor = useFloorMap(floorId);
    const floor = floorId ? requestedFloor : activeFloor;
    const tables = useTablesByFloorMap(active.id, floor.data?.id);
    const guests = useGuestsByOrganization(active.organizationId);
    const users = useUsersByOrganization(active.organizationId);
    const {can} = usePermissionGate();
    const update = useUpdateServiceReservation();
    const {toggleDrawer, isDrawerOpen} = useDrawer();
    const onMobileNav = useMobileNavHandler({onToggleDrawer: toggleDrawer});
    const [now, setNow] = useState(Date.now);
    const [error, setError] = useState('');
    const [errorRevision, setErrorRevision] = useState(0);
    const [selectedAssignTable, setSelectedAssignTable] = useState<{id: string; label: string} | null>(null);
    const [recentAssignment, setRecentAssignment] = useState<{id: string; tableId: string; date: string} | null>(null);
    const [notice, setNotice] = useState('');
    const [tableNotice, setTableNotice] = useState<string | null>(null);
    const [dismissedAssignmentPrompt, setDismissedAssignmentPrompt] = useState<string | null>(null);
    const [checkInTarget, setCheckInTarget] = useState<{id: string; guestName: string; tableLabel: string} | null>(null);
    useEffect(() => {
        const timer = window.setInterval(() => setNow(Date.now()), 30_000);

        return () => window.clearInterval(timer);
    }, []);
    useEffect(() => {
        if (!notice) return;

        const timer = window.setTimeout(() => setNotice(''), 5000);

        return () => window.clearTimeout(timer);
    }, [notice]);

    const {timeZone} = resolveVenueTimeZone(venue.data?.timeZone);
    const today = venue.data ? getVenueServiceDate({...venue.data, timeZone}, new Date(now)) : new Date(now).toISOString().slice(0, 10);
    const params = new URLSearchParams(location.search);
    const requestedDate = params.get('date');
    const requestedHighlight = params.get('highlight') ?? undefined;
    const {level, setLevel} = useOperationalFloorLevel(Boolean(floor.data?.secondLevel),
        tables.data?.find((table) => table.id === (tableId ?? requestedHighlight ?? existing?.originalTableId))?.level);
    const currentFloor = floor.data ? floorAtLevel(floor.data, level) : null;
    const currentTables = tablesAtLevel(tables.data ?? [], level);
    const date = requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) && !Number.isNaN(Date.parse(requestedDate)) ? requestedDate : today;
    const search = `?date=${encodeURIComponent(date)}${floor.data?.secondLevel ? `&level=${level}` : ''}`;
    const viewSearch = requestedHighlight ? `${search}&highlight=${encodeURIComponent(requestedHighlight)}` : search;
    const floorPath = `/operations/reservations/floor/${floor.data?.id ?? floorId ?? ''}`;
    const draftAssignmentMode = Boolean(assignment && assignment.floorId === floorId && assignment.venueId === active.id &&
        assignment.organizationId === active.organizationId &&
        Number.isFinite(Date.parse(assignment.startsAt)) && (!assignment.endsAt || Date.parse(assignment.endsAt) > Date.parse(assignment.startsAt)));
    const existingAssignmentMode = Boolean(existing && existing.floorId === floorId && existing.venueId === active.id &&
        existing.organizationId === active.organizationId);
    const assignmentMode = draftAssignmentMode || existingAssignmentMode;
    const assignmentPromptId = existingAssignmentMode ? existing?.reservationId : draftAssignmentMode
        ? assignment?.reservation?.id ?? assignment?.startsAt : undefined;
    const assignmentDate = assignmentMode ? existing?.date ?? assignment?.draft.date : undefined;
    const browsingOtherDate = Boolean(assignmentDate && assignmentDate !== date);
    const bookings = useScheduleReservations(active.organizationId, active.id,
        assignmentMode ? shiftScheduleDate(date, -2) : date, assignmentMode ? shiftScheduleDate(date, 2) : date,
        {refetchInterval: 30_000, context: {kind: 'service'}});
    const existingBooking = existingAssignmentMode ? (bookings.data ?? []).find((item) => item.id === existing?.reservationId &&
        item.bookingType === 'service' && item.organizationId === active.organizationId && item.venueId === active.id &&
        item.serviceDate === date && (item.tableId ?? null) === existing?.originalTableId && ACTIVE_RESERVATION_STATUSES.includes(item.status)) : undefined;
    const dayBookings = useMemo(() => {
        const items = (bookings.data ?? []).filter((item) => item.bookingType === 'service' && item.serviceDate === date);

        return recentAssignment?.date === date ? items.map((item) => item.id === recentAssignment.id
            ? {...item, tableId: recentAssignment.tableId, status: 'confirmed' as const} : item) : items;
    }, [bookings.data, date, recentAssignment]);
    useEffect(() => {
        if (!assignmentMode && recentAssignment && (bookings.data ?? []).some((item) => item.id === recentAssignment.id &&
            item.tableId === recentAssignment.tableId && item.status === 'confirmed')) setRecentAssignment(null);
    }, [assignmentMode, bookings.data, recentAssignment]);
    const conflictingBookings = useMemo(() => {
        if (!assignmentMode || (existingAssignmentMode && !existingBooking) || (!existingAssignmentMode && !assignment)) return [];

        const proposed: TableBookingInterval = {kind: 'service', eventId: null, serviceDate: assignment?.draft.date ?? existing?.date,
            start: Date.parse(existingBooking?.bookingType === 'service' ? existingBooking.startsAt : assignment!.startsAt),
            end: Date.parse((existingBooking?.bookingType === 'service' ? existingBooking.endsAt : assignment!.endsAt) || '')};

        return (bookings.data ?? []).filter((booking) => {
            if (booking.bookingType !== 'service' || booking.serviceDate !== (assignment?.draft.date ?? existing?.date) ||
                !booking.tableId || booking.id === (existing?.reservationId ?? assignment?.reservation?.id)) return false;

            try {
                const interval = bookingInterval(booking, {timeZone});

                return interval ? bookingsConflict(proposed, interval) : false;
            } catch {
                return true;
            }
        });
    }, [assignmentMode, existingAssignmentMode, existingBooking, existing, assignment, bookings.data, timeZone]);
    const roomWidth = currentFloor?.canvasWidth ?? ROOM_WIDTH;
    const roomHeight = currentFloor?.canvasHeight ?? ROOM_HEIGHT;
    const {viewport, containerSize, fitToScreen} = useFloorMapViewport(roomWidth, roomHeight);
    const statusMap: Record<string, TableStatus> = useMemo(() => deriveTableStatusMap(dayBookings, true), [dayBookings]);
    const highlightedTableId = requestedHighlight && (statusMap[requestedHighlight] === 'reserved' || statusMap[requestedHighlight] === 'occupied')
        ? requestedHighlight : undefined;
    const tableBookings = dayBookings.filter((item) => item.tableId === tableId && ACTIVE_RESERVATION_STATUSES.includes(item.status));
    const canCreate = can('reservations', PermissionAction.CREATE);
    const canUpdate = can('reservations', PermissionAction.UPDATE);
    const failed = venue.isError || floor.isError || tables.isError || bookings.isError;
    const loading = venue.isLoading || floor.isLoading || (Boolean(floor.data) && tables.isLoading) || bookings.isLoading;
    const selectedTable = tables.data?.find((table) => table.id === tableId);
    const editing = dayBookings.find((item) => item.id === reservationId && item.tableId === tableId && item.bookingType === 'service');
    const validFloor = !floor.data || (floor.data.venueId === active.id && floor.data.organizationId === active.organizationId);
    const singleServiceBooking = tableBookings.length === 1 && tableBookings[0]?.bookingType === 'service' ? tableBookings[0] : null;
    const detail = singleServiceBooking ? buildReservationDisplayData(
        singleServiceBooking,
        new Map((guests.data ?? []).map((guest) => [guest.id, guest])),
        new Map((users.data ?? []).map((user) => [user.id, `${user.firstName} ${user.lastName}`.trim() || user.email])),
        new Map((tables.data ?? []).map((table) => [table.id, table.label])),
        timeZone
    ) : null;

    useEffect(() => {
        if (loading || failed || !floor.data || !validFloor || !tableId) return;

        if (!selectedTable || (action === 'add' && !canCreate) || (action === 'edit' && (!canUpdate || !editing))) {
            setError('This table or reservation is unavailable, or you do not have permission to change it.');
            navigate(`${floorPath}${search}`, {replace: true});
        }
    }, [loading, failed, floor.data, validFloor, tableId, selectedTable, action, canCreate, canUpdate, editing, navigate, floorPath, search]);

    function closeTable() {
        setError('');
        navigate(`${floorPath}${viewSearch}`, {replace: true, state: routeState?.fromRestaurantList || routeState?.fromRestaurantSchedule ? routeState : null});
    }

    function finishBooking(status: ReservationStatus) {
        setNotice(reservationId ? 'Reservation updated.' : 'Reservation created.');

        if (status !== 'completed') {
            closeTable();

            return;
        }

        setError('');
        navigate(`${floorPath}${search}`, {replace: true, state: routeState?.fromRestaurantSchedule ? {fromRestaurantSchedule: true} : null});
    }

    function openTable(id: string, suffix: string) {
        setError('');
        navigate(`${floorPath}/tables/${id}/${suffix}${viewSearch}`, {state: routeState?.fromRestaurantList || routeState?.fromRestaurantSchedule ? routeState : null});
    }

    function returnToEditor(tableIdToAssign?: string) {
        if (!assignment) return;

        const draft = tableIdToAssign ? {...assignment.draft, tableId: tableIdToAssign,
            status: ACTIVE_RESERVATION_STATUSES.includes(assignment.draft.status) && assignment.draft.status !== 'waiting'
                ? assignment.draft.status : 'confirmed' as const} : assignment.draft;
        navigate(`/operations/schedule${floor.data?.secondLevel ? `?level=${level}` : ''}`,
            {replace: true, state: {restaurantEditor: {reservation: assignment.reservation, draft}}});
    }

    function returnToSchedule() {
        navigate(`/operations/schedule${floor.data?.secondLevel ? `?level=${level}` : ''}`,
            {replace: true, state: {restaurantScheduleDate: existing?.date ?? date}});
    }

    function changeWorkingDate(next?: string) {
        const query = new URLSearchParams();

        if (next) query.set('date', next);

        if (floor.data?.secondLevel) query.set('level', String(level));

        navigate(`${floorPath}${query.size ? '?' + query : ''}`, {replace: true, state: routeState});
    }

    async function confirmExistingAssignment() {
        if (!existing || !existingBooking || !selectedAssignTable || !canUpdate || update.isPending) return;

        setError('');

        try {
            await update.mutateAsync({reservationId: existing.reservationId, data: {tableId: selectedAssignTable.id, status: 'confirmed'},
                assignExisting: {organizationId: existing.organizationId, venueId: existing.venueId, originalTableId: existing.originalTableId}});
            setRecentAssignment({id: existing.reservationId, tableId: selectedAssignTable.id, date});
            setSelectedAssignTable(null);
            setNotice('Table assigned.');
            navigate(`${floorPath}${search}`, {replace: true, state: routeState?.fromRestaurantList
                ? {fromRestaurantList: true} : {fromRestaurantSchedule: true}});
        } catch (cause) {
            setSelectedAssignTable(null);
            setError(cause instanceof Error ? cause.message : 'Failed to assign table. Please try again.');
            setErrorRevision((revision) => revision + 1);
        }
    }

    function selectTable(id: string) {
        if (failed || loading) return;

        if ((assignment || existing) && !assignmentMode) {
            setError('This assignment is no longer available for the selected venue. Return to the reservation.');

            return;
        }

        if (assignmentMode) {
            if (browsingOtherDate) {
                setTableNotice('Return to the reservation date to assign a table.');

                return;
            }

            if (existing ? !canUpdate : assignment?.reservation ? !canUpdate : !canCreate) {
                setError('You do not have permission to assign this reservation.');

                return;
            }

            const table = tables.data?.find((item) => item.id === id);

            if (existing && (!existingBooking || existingBooking.bookingType !== 'service' ||
                !Number.isFinite(Date.parse(existingBooking.startsAt)) || (existingBooking.endsAt &&
                (!Number.isFinite(Date.parse(existingBooking.endsAt)) || Date.parse(existingBooking.endsAt) <= Date.parse(existingBooking.startsAt))))) {
                setError('This reservation is no longer available for assignment.');

                return;
            }

            const displayedStatus = statusMap[id];
            const conflict = (Boolean(existing) && (displayedStatus === 'reserved' || displayedStatus === 'occupied')) ||
                conflictingBookings.some((booking) => booking.tableId === id);

            if (conflict) {
                setError('');
                setTableNotice('Table has a different reservation assigned.');

                return;
            }

            const count = existing ? existingBooking?.guestsCount ?? 0 : Number(assignment?.draft.count);

            if (!table || !Number.isInteger(count) || count < 1 || table.capacity < count) {
                setError('This table cannot accommodate the selected party.');

                return;
            }

            setTableNotice(null);

            if (existing) {
                setSelectedAssignTable({id, label: table.label});
            } else {
                returnToEditor(id);
            }

            return;
        }

        const target = routeState?.restaurantCheckInReservationId && requestedHighlight === id
            ? dayBookings.find((item) => item.id === routeState.restaurantCheckInReservationId && item.tableId === id) : undefined;

        if (target && canUpdate && ['confirmed', 'pending', 'arrived', 'waiting'].includes(target.status)) {
            setError('');
            setCheckInTarget({id: target.id, guestName: guestDisplayName(guests.data?.find((guest) => guest.id === target.guestId)),
                tableLabel: tables.data?.find((table) => table.id === id)?.label ?? id});

            return;
        }

        const hasBookings = dayBookings.some((item) => item.tableId === id && ACTIVE_RESERVATION_STATUSES.includes(item.status));
        openTable(id, !hasBookings && canCreate ? 'add' : 'details');
    }

    async function checkIn(id: string) {
        setError('');

        try {
            await update.mutateAsync({reservationId: id, data: {status: 'checked_in'}});
            setNotice('Reservation checked in.');

            if (checkInTarget?.id === id) setCheckInTarget(null);
            else closeTable();
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Unable to check in this reservation.');
            setErrorRevision((revision) => revision + 1);
        }
    }

    return (
        <FloorPlanPageShell footer={<MobileBottomNav value={null} isMenuActive={isDrawerOpen} onChange={onMobileNav} />}>
            <FloorPlanPageHeader title='Restaurant floor' description={assignmentMode ? 'Select a table for this reservation.' : 'Select a table to view or add a reservation.'}
                onBack={() => routeState?.fromRestaurantList ? navigate('/operations/reservations?mode=restaurant')
                    : existing || routeState?.fromRestaurantSchedule ? returnToSchedule() : assignment ? returnToEditor() : onMobileNav('overview')} onRecenter={fitToScreen} onOpenMenu={toggleDrawer} dividerSpacing={0}
                actions={<Stack direction='row' spacing={1} useFlexGap sx={{alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap'}}>
                    {/* Under the date on phones, before it on wider screens. */}
                    {floor.data?.secondLevel && <Box sx={{order: {xs: 1, sm: 0}}}><FloorLevelSwitch level={level} onChange={setLevel}/></Box>}
                {!assignment && !existing && (
                    <Stack direction='row' useFlexGap spacing={{xs: 0.5, sm: 1}} sx={{alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end', width: {xs: '100%', sm: 'auto'}}}>
                        <Button variant='outlined' sx={{flex: {xs: '1 0 auto', sm: '0 0 auto'}, px: {xs: 1, sm: 2}}} onClick={() => changeWorkingDate()}>Today</Button>
                        {/* On a phone the date never shrinks below its full text; the schedule button wraps instead. */}
                        <Stack direction='row' sx={{alignItems: 'center', flex: {xs: '2 0 212px', sm: '0 0 auto'}, minWidth: 0}}>
                            <IconButton aria-label='Previous day' onClick={() => changeWorkingDate(shiftScheduleDate(date, -1))}><ChevronLeft /></IconButton>
                            <Box sx={{width: {xs: 'auto', sm: 170}, flex: {xs: 1, sm: '0 0 auto'}, minWidth: 0,
                                '& .MuiPickersInputBase-root': {px: {xs: 1, sm: 1.75}, fontSize: {xs: '0.875rem', sm: '1rem'}}}}>
                                <DatePicker label='Working date' value={dayjs(date)} format='DD/MMM/YYYY' closeOnSelect
                                    slotProps={compactPickerSlotProps({disabled: false, error: false, shrinkLabel: true})}
                                    onChange={(value) => {
                                        if (value?.isValid() && value.format('YYYY-MM-DD') !== date) changeWorkingDate(value.format('YYYY-MM-DD'));
                                    }} />
                            </Box>
                            <IconButton aria-label='Next day' onClick={() => changeWorkingDate(shiftScheduleDate(date, 1))}><ChevronRight /></IconButton>
                        </Stack>
                        <Tooltip title='Open schedule' placement='top-end' arrow describeChild slotProps={{tooltip: {sx: {fontSize: '0.8rem'}}}}>
                            <IconButton component={Link} to={`/operations/schedule${floor.data?.secondLevel ? `?level=${level}` : ''}`}
                                state={{restaurantScheduleDate: date}} aria-label='Open schedule' sx={{color: 'common.white'}}>
                                <CalendarMonthOutlined sx={{fontSize: 28}} />
                            </IconButton>
                        </Tooltip>
                    </Stack>
                )}</Stack>} />
            {assignmentPromptId && dismissedAssignmentPrompt !== assignmentPromptId && <Container maxWidth='lg' sx={{pt: 1, flexShrink: 0}}>
                <PageInfoBanner onClose={() => setDismissedAssignmentPrompt(assignmentPromptId)}>
                    Please assign the selected reservation to a free table
                </PageInfoBanner>
            </Container>}
            {error && !tableId && <Container maxWidth='lg' sx={{pt: 1, flexShrink: 0}}>
                {error === TABLE_CONFLICT_MESSAGE
                    ? <ErrorBanner message={error} onClose={() => setError('')} resetKey={errorRevision} />
                    : <AppBanner severity='warning' onClose={() => setError('')}>{error}</AppBanner>}
            </Container>}
            {notice && <Container maxWidth='lg' sx={{pt: 2.5, flexShrink: 0}}>
                <SuccessBanner message={notice} onClose={() => setNotice('')} />
            </Container>}
            <FloorPlanNotice message={tableNotice} onClose={() => setTableNotice(null)} />
            {browsingOtherDate && <Container maxWidth='lg' sx={{pt: 1, flexShrink: 0}}>
                <PageInfoBanner>
                    <Stack direction={{xs: 'column', sm: 'row'}} spacing={1} sx={{alignItems: {sm: 'center'}, justifyContent: 'space-between'}}>
                        <Typography variant='body2'>Return to the reservation date to assign a table.</Typography>
                        <Button color='inherit' onClick={() => changeWorkingDate(assignmentDate)}>Return to reservation date</Button>
                    </Stack>
                </PageInfoBanner>
            </Container>}
            {existingAssignmentMode && !browsingOtherDate && !loading && !failed && !existingBooking && <Container maxWidth='lg' sx={{pt: 1, flexShrink: 0}}>
                <AppBanner severity='warning'>This reservation is no longer available for assignment.</AppBanner>
            </Container>}
            <Box sx={{flex: 1, minHeight: 0, position: 'relative', overflow: 'hidden'}}>
                {!failed && loading ? (
                    <Box sx={{position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', pointerEvents: 'none'}}>
                        <FloorLoader label='Loading restaurant floor'/>
                    </Box>
                )
                    : failed || !validFloor || !floor.data ? (
                        <Container maxWidth='lg' sx={{pt: 2}}>
                            {failed ? <AppBanner severity='error' action={<Button color='inherit' onClick={() => {
                                void venue.refetch(); void floor.refetch(); void tables.refetch(); void bookings.refetch();
                            }}>Retry</Button>}>Unable to load the restaurant floor.</AppBanner>
                                : !validFloor ? <AppBanner severity='error'>This floor does not belong to the selected venue.</AppBanner>
                                    : <AppBanner severity='info' action={<BannerLinkButton to='/floor-maps' resource='floors'>Floors</BannerLinkButton>}>
                                        Activate a floor map for this venue to view its tables.
                                    </AppBanner>}
                        </Container>
                    )
                        : (
                            <FloorCanvas {...viewport} floorMapId={floor.data.id} venueId={active.id ?? ''}
                                structureElements={currentFloor?.structureElements}
                                decorElements={currentFloor?.decorElements}
                                objectOrder={currentFloor?.objectOrder} layoutTables={currentTables}
                                gridStep={currentFloor?.gridStep ?? DEFAULT_GRID_STEP} canvasContainerRef={containerSize.ref}
                                containerWidth={containerSize.width} containerHeight={containerSize.height}
                                showGrid={false} previewMode tableClickable interactive={false}
                                highlightedTableId={highlightedTableId} highlightSelectedTable={false}
                                backgroundColor={currentFloor?.backgroundColor ?? '#333333'}
                                roomWidth={roomWidth} roomHeight={roomHeight} onTableClick={selectTable} tableStatusOverride={statusMap} />
                        )}
            </Box>
            {action === 'details' && !loading && !failed && selectedTable && validFloor && detail && (
                <ReservationDetailModal open reservation={detail} onClose={closeTable} hideFloorPlanAction canUpdateReservation={canUpdate}
                    onEdit={canUpdate && singleServiceBooking && tableId
                        ? () => openTable(tableId, `reservations/${singleServiceBooking.id}/edit`) : undefined}
                    onCheckIn={canUpdate ? (id) => { void checkIn(id); } : undefined}
                    isCheckInPending={update.isPending} errorMessage={error} onErrorClose={() => setError('')} errorRevision={errorRevision} />
            )}
            {action === 'details' && !loading && !failed && selectedTable && validFloor && !detail && (
            <Dialog open onClose={closeTable} fullWidth maxWidth='xs' slotProps={{...dialogSlotProps, paper: {sx: (theme: Theme) => ({
                ...dialogPaperSx(theme), borderRadius: 2, bgcolor: 'background.paper', maxHeight: {xs: '75dvh', sm: 'none'}, m: {xs: 1, sm: 2},
            })}}}>
                <DialogTitle>
                    <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                        <Typography variant='h6' sx={{fontWeight: 400}}>Table {selectedTable?.label ?? ''}</Typography>
                        <IconButton onClick={closeTable} size='small' aria-label='Close' sx={{color: 'text.secondary'}}><Close fontSize='small' /></IconButton>
                    </Box>
                </DialogTitle>
                <Divider sx={{borderColor: 'rgba(255, 255, 255, 0.08)'}} />
                <DialogContent>
                    <Stack spacing={1.5}>
                        {error && <ErrorBanner message={error} onClose={() => setError('')} resetKey={errorRevision} />}
                        {!tableBookings.length && <Typography>No active reservations for this service date.</Typography>}
                        {tableBookings.map((item) => (
                            <Box key={item.id} sx={{p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2}}>
                                <Typography sx={{fontWeight: 600}}>{guestDisplayName(guests.data?.find((guest) => guest.id === item.guestId))}</Typography>
                                <Typography variant='body2'>{item.bookingType === 'service'
                                    ? `${instantToVenueParts(item.startsAt, venue.data?.timeZone || 'UTC').time}${item.endsAt ? ` – ${instantToVenueParts(item.endsAt, venue.data?.timeZone || 'UTC').time}` : ''}`
                                    : item.time} · {item.guestsCount} guests</Typography>
                                <Chip size='small' label={item.status.replace('_', ' ')} sx={{mt: 1}} />
                                {item.bookingType === 'service' && canUpdate && (
                                    <Stack direction='row' spacing={1} sx={{mt: 1}}>
                                        <Button variant='outlined' size='small' sx={{textTransform: 'none'}} onClick={() => openTable(tableId!, `reservations/${item.id}/edit`)}>Edit</Button>
                                        {item.status !== 'checked_in' && <Button variant='outlined' color='success' size='small' sx={{textTransform: 'none'}} disabled={update.isPending} onClick={() => { void checkIn(item.id); }}>Check in</Button>}
                                    </Stack>
                                )}
                                {item.bookingType !== 'service' && (
                                    <Button variant='outlined' size='small' sx={{textTransform: 'none'}} component={Link} to={`/operations/reservations/${item.id}/details?eventId=${encodeURIComponent(item.eventId)}`}>
                                        View event reservation
                                    </Button>
                                )}
                            </Box>
                        ))}
                    </Stack>
                </DialogContent>
                <Divider sx={{borderColor: 'rgba(255, 255, 255, 0.08)'}} />
                <DialogActions sx={{px: 3, pb: 2, pt: 1.5, borderTop: '1px solid', borderColor: 'rgba(255, 255, 255, 0.22)'}}>
                    <Button onClick={closeTable} variant='outlined' size='small' sx={{textTransform: 'none', fontWeight: 600}}>Close</Button>
                </DialogActions>
            </Dialog>
            )}
            {!loading && !failed && validFloor && selectedTable && ((action === 'add' && canCreate) || (action === 'edit' && canUpdate && editing)) && (
                <RestaurantBookingDialog key={reservationId ?? 'new'}
                    reservation={editing?.bookingType === 'service' ? editing : undefined}
                    canDelete={can('reservations', PermissionAction.DELETE)}
                    floorId={floor.data?.id} tableId={selectedTable.id} serviceDate={date} onClose={closeTable} onSaved={finishBooking} />
            )}
            {existing && <AssignTableConfirmation table={selectedAssignTable}
                guestName={guestDisplayName(guests.data?.find((guest) => guest.id === existingBooking?.guestId))}
                pending={update.isPending} onCancel={() => setSelectedAssignTable(null)}
                onConfirm={() => { void confirmExistingAssignment(); }} />}
            <CheckInReservationConfirmation open={!!checkInTarget} guestName={checkInTarget?.guestName ?? ''}
                tableLabel={checkInTarget?.tableLabel ?? ''} pending={update.isPending} error={checkInTarget ? error : ''}
                onCancel={() => { setCheckInTarget(null); setError(''); }}
                onConfirm={() => { if (checkInTarget && !update.isPending && canUpdate) void checkIn(checkInTarget.id); }} />
        </FloorPlanPageShell>
    );
}

export default RestaurantFloorPage;
