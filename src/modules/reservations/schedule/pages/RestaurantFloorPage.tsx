import {useEffect, useMemo, useState} from 'react';
import {Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Stack, Tooltip, Typography} from '@mui/material';
import {CalendarMonthOutlined} from '@mui/icons-material';
import {DatePicker} from '@mui/x-date-pickers/DatePicker';
import dayjs from 'dayjs';
import {Link, useLocation, useNavigate, useParams} from 'react-router-dom';

import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useVenue} from '@/hooks/venues.hooks';
import {useActiveFloorMap, useFloorMap} from '@/hooks/floorMaps.hooks';
import {useTablesByFloorMap} from '@/hooks/tables.hooks';
import {useScheduleReservations, useUpdateServiceReservation} from '@/hooks/reservations.hooks';
import {useGuestsByOrganization} from '@/hooks/guests.hooks';
import {useUsersByOrganization} from '@/hooks/users.hooks';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {PermissionAction} from '@/utils/permission';
import {compactPickerSlotProps} from '@utils/mui/compactPickerSlotProps';
import {getVenueServiceDate, instantToVenueParts, resolveVenueTimeZone} from '@/utils/venue-time';
import type {TableStatus} from '@/types/firestore';
import {ACTIVE_RESERVATION_STATUSES} from '@/services/reservation-availability';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {useMobileNavHandler} from '@modules/dashboard/hooks/useMobileNavHandler';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import FloorPlanPageShell from '@modules/floorEditor/components/FloorPlanPageShell';
import FloorPlanPageHeader from '@modules/floorEditor/components/FloorPlanPageHeader';
import FloorCanvas from '@modules/floorEditor/components/FloorCanvas';
import {useFloorMapViewport} from '@modules/floorEditor/hooks/useFloorMapViewport';
import {ROOM_WIDTH, ROOM_HEIGHT} from '@modules/floorEditor/utils/gridUtils';
import {DEFAULT_GRID_STEP} from '@modules/floorEditor/utils/snapUtils';
import {deriveTableStatusMap} from '@modules/floorEditor/utils/tableUtils';
import {guestDisplayName} from '@modules/reservations/schedule/utils/scheduleData';
import RestaurantBookingDialog from '@modules/reservations/schedule/components/RestaurantBookingDialog';
import ReservationDetailModal from '@modules/reservations/components/ReservationDetailModal';
import {buildReservationDisplayData} from '@modules/reservations/types';

function RestaurantFloorPage() {
    const {floorId, tableId, reservationId} = useParams<{floorId?: string; tableId?: string; reservationId?: string}>();
    const navigate = useNavigate();
    const location = useLocation();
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
    useEffect(() => {
        const timer = window.setInterval(() => setNow(Date.now()), 30_000);

        return () => window.clearInterval(timer);
    }, []);

    const {timeZone} = resolveVenueTimeZone(venue.data?.timeZone);
    const today = venue.data ? getVenueServiceDate({...venue.data, timeZone}, new Date(now)) : new Date(now).toISOString().slice(0, 10);
    const requestedDate = new URLSearchParams(location.search).get('date');
    const date = requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) && !Number.isNaN(Date.parse(requestedDate)) ? requestedDate : today;
    const search = `?date=${encodeURIComponent(date)}`;
    const floorPath = `/operations/reservations/floor/${floor.data?.id ?? floorId ?? ''}`;
    const bookings = useScheduleReservations(active.organizationId, active.id, date, date, {refetchInterval: 30_000});
    const roomWidth = floor.data?.canvasWidth ?? ROOM_WIDTH;
    const roomHeight = floor.data?.canvasHeight ?? ROOM_HEIGHT;
    const {viewport, containerSize, fitToScreen} = useFloorMapViewport(roomWidth, roomHeight);
    const statusMap: Record<string, TableStatus> = useMemo(
        () => deriveTableStatusMap(bookings.data ?? [], true), [bookings.data]
    );
    const tableBookings = (bookings.data ?? []).filter((item) => item.tableId === tableId && ACTIVE_RESERVATION_STATUSES.includes(item.status));
    const canCreate = can('reservations', PermissionAction.CREATE);
    const canUpdate = can('reservations', PermissionAction.UPDATE);
    const failed = venue.isError || floor.isError || tables.isError || bookings.isError;
    const loading = venue.isLoading || floor.isLoading || (Boolean(floor.data) && tables.isLoading) || bookings.isLoading;
    const selectedTable = tables.data?.find((table) => table.id === tableId);
    const editing = (bookings.data ?? []).find((item) => item.id === reservationId && item.tableId === tableId && item.bookingType === 'service');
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
        navigate(`${floorPath}${search}`, {replace: true});
    }

    function openTable(id: string, suffix: string) {
        setError('');
        navigate(`${floorPath}/tables/${id}/${suffix}${search}`);
    }

    function selectTable(id: string) {
        if (failed || loading) return;
        const hasBookings = (bookings.data ?? []).some((item) => item.tableId === id && ACTIVE_RESERVATION_STATUSES.includes(item.status));
        openTable(id, !hasBookings && canCreate ? 'add' : 'details');
    }

    async function checkIn(id: string) {
        setError('');

        try {
            await update.mutateAsync({reservationId: id, data: {status: 'checked_in'}});
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Unable to check in this reservation.');
        }
    }

    return (
        <FloorPlanPageShell footer={<MobileBottomNav value={null} isMenuActive={isDrawerOpen} onChange={onMobileNav} />}>
            <FloorPlanPageHeader title='Restaurant floor' description='Select a table to view or add a reservation.'
                onBack={() => onMobileNav('overview')} onRecenter={fitToScreen} onOpenMenu={toggleDrawer} dividerSpacing={0}
                actions={(
                    <Stack direction='row' spacing={1} useFlexGap sx={{alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end', width: {xs: '100%', sm: 'auto'}}}>
                        <Button variant='outlined' sx={{flex: {xs: '1 1 auto', sm: '0 0 auto'}}} onClick={() => navigate(floorPath, {replace: true})}>Today</Button>
                        <Box sx={{width: {xs: 'auto', sm: 170}, flex: {xs: '2 1 130px', sm: '0 0 auto'}, minWidth: 0, maxWidth: '100%'}}>
                            <DatePicker label='Working date' value={dayjs(date)} format='DD/MMM/YYYY' closeOnSelect
                                slotProps={compactPickerSlotProps({disabled: false, error: false, shrinkLabel: true})}
                                onChange={(value) => {
                                    if (value?.isValid()) navigate(`${floorPath}?date=${encodeURIComponent(value.format('YYYY-MM-DD'))}`, {replace: true});
                                }} />
                        </Box>
                        <Tooltip title='Open schedule' placement='top-end' arrow describeChild slotProps={{tooltip: {sx: {fontSize: '0.8rem'}}}}>
                            <IconButton component={Link} to='/operations/reservations/schedule' aria-label='Open schedule' sx={{color: 'common.white'}}>
                                <CalendarMonthOutlined sx={{fontSize: 28}} />
                            </IconButton>
                        </Tooltip>
                    </Stack>
                )} />
            {error && !tableId && <Alert severity='warning' onClose={() => setError('')}>{error}</Alert>}
            <Box sx={{flex: 1, minHeight: 0, position: 'relative', overflow: 'hidden'}}>
                {failed ? <Alert severity='error' action={<Button color='inherit' onClick={() => {
                    void venue.refetch(); void floor.refetch(); void tables.refetch(); void bookings.refetch();
                }}>Retry</Button>}>Unable to load the restaurant floor.</Alert>
                    : loading ? (
                        <Box sx={{position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', pointerEvents: 'none'}}>
                            <CircularProgress aria-label='Loading restaurant floor' />
                        </Box>
                    )
                        : !validFloor ? <Alert severity='error'>This floor does not belong to the selected venue.</Alert>
                            : !floor.data ? <Alert severity='info' action={<Button component={Link} to='/floor-maps'>Floor maps</Button>}>
                            Activate a floor map for this venue to view its tables.
                        </Alert> : (
                            <FloorCanvas {...viewport} floorMapId={floor.data.id} venueId={active.id ?? ''}
                                gridStep={floor.data.gridStep ?? DEFAULT_GRID_STEP} canvasContainerRef={containerSize.ref}
                                containerWidth={containerSize.width} containerHeight={containerSize.height}
                                showGrid={false} previewMode tableClickable interactive={false}
                                backgroundColor={floor.data.backgroundColor ?? '#333333'}
                                roomWidth={roomWidth} roomHeight={roomHeight} onTableClick={selectTable} tableStatusOverride={statusMap} />
                        )}
            </Box>
            {action === 'details' && !loading && !failed && selectedTable && validFloor && detail && (
                <ReservationDetailModal open reservation={detail} onClose={closeTable} hideFloorPlanAction canUpdateReservation={canUpdate}
                    onEdit={canUpdate && singleServiceBooking && tableId
                        ? () => openTable(tableId, `reservations/${singleServiceBooking.id}/edit`) : undefined}
                    onCheckIn={canUpdate ? (id) => { void checkIn(id); } : undefined}
                    onAddForTable={canCreate && tableId ? () => openTable(tableId, 'add') : undefined}
                    isCheckInPending={update.isPending} errorMessage={error} />
            )}
            {action === 'details' && !loading && !failed && selectedTable && validFloor && !detail && (
            <Dialog open onClose={closeTable} fullWidth maxWidth='sm'>
                <DialogTitle>Table {selectedTable?.label ?? ''}</DialogTitle>
                <DialogContent>
                    <Stack spacing={1.5}>
                        {error && <Alert severity='error'>{error}</Alert>}
                        {!tableBookings.length && <Typography>No active reservations for this service date.</Typography>}
                        {tableBookings.map((item) => (
                            <Box key={item.id} sx={{p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2}}>
                                <Typography sx={{fontWeight: 600}}>{guestDisplayName(guests.data?.find((guest) => guest.id === item.guestId))}</Typography>
                                <Typography variant='body2'>{item.bookingType === 'service'
                                    ? `${instantToVenueParts(item.startsAt, venue.data?.timeZone || 'UTC').time} – ${instantToVenueParts(item.endsAt, venue.data?.timeZone || 'UTC').time}`
                                    : item.time} · {item.guestsCount} guests</Typography>
                                <Chip size='small' label={item.status.replace('_', ' ')} sx={{mt: 1}} />
                                {item.bookingType === 'service' && canUpdate && (
                                    <Stack direction='row' spacing={1} sx={{mt: 1}}>
                                        <Button onClick={() => openTable(tableId!, `reservations/${item.id}/edit`)}>Edit</Button>
                                        {item.status !== 'checked_in' && <Button disabled={update.isPending} onClick={() => { void checkIn(item.id); }}>Check in</Button>}
                                    </Stack>
                                )}
                                {item.bookingType !== 'service' && (
                                    <Button component={Link} to={`/operations/reservations/${item.id}/details?eventId=${encodeURIComponent(item.eventId)}`}>
                                        View event reservation
                                    </Button>
                                )}
                            </Box>
                        ))}
                    </Stack>
                </DialogContent>
                <DialogActions>
                    <Button onClick={closeTable}>Close</Button>
                    {canCreate && <Button variant='contained' onClick={() => openTable(tableId!, 'add')}>Add reservation</Button>}
                </DialogActions>
            </Dialog>
            )}
            {!loading && !failed && validFloor && selectedTable && ((action === 'add' && canCreate) || (action === 'edit' && canUpdate && editing)) && (
                <RestaurantBookingDialog key={reservationId ?? 'new'}
                    reservation={editing?.bookingType === 'service' ? editing : undefined}
                    floorId={floor.data?.id} tableId={selectedTable.id} serviceDate={date} onClose={closeTable} />
            )}
        </FloorPlanPageShell>
    );
}

export default RestaurantFloorPage;
