import {useNavigate} from 'react-router-dom';
import {Box, Button, Tooltip, Typography} from '@mui/material';
import {
    AccessTimeOutlined,
    AddOutlined,
    CalendarMonthOutlined,
    CheckCircleOutlined,
    DeleteOutlined,
    EditOutlined,
    EmailOutlined,
    EventAvailableOutlined,
    LocalOfferOutlined,
    PeopleOutlined,
    PersonAddAltOutlined,
    PersonOutlined,
    PhoneOutlined,
    TableRestaurantOutlined,
} from '@mui/icons-material';

import DetailRow from '@modules/app/components/DetailRow';
import DetailSection from '@modules/app/components/DetailSection';
import DetailsDialog from '@modules/app/components/DetailsDialog';
import ErrorBanner from '@modules/app/components/ErrorBanner';
import ReservationStatusPill from '@modules/reservations/components/ReservationStatusPill';
import ReservationTagChip from '@modules/reservations/components/ReservationTagChip';
import {detailCheckInButtonSx, detailCloseButtonSx} from '@modules/reservations/styles/reservationDetails.styles';
import {isServiceReserved} from '@modules/reservations/types';
import type {ReservationDisplayData} from '@modules/reservations/types';
import {formatDateTime} from '@utils/date-utils';
import {formButtonSx} from '@utils/mui/formButtonSx';

/**
 * Read-only reservation detail.
 *
 * `onEdit`, `onDelete` and `onCheckIn` are optional and each hides its own action.
 * That is what makes the modal safe for a read-only operator: omitting the
 * callbacks (reservations without the UPDATE or DELETE bit) yields a genuinely
 * view-only modal rather than buttons that fail on click.
 */
interface ReservationDetailModalProps {
    open: boolean;
    reservation: ReservationDisplayData | null;
    onClose: () => void;
    onEdit?: () => void;
    /** Asks for confirmation; the caller resolved `reservations` DELETE. */
    onDelete?: () => void;
    onCheckIn?: (id: string) => void;
    /** Books the same table for another time. */
    onAdd?: () => void;
    onAssignTable?: () => void;
    onViewTable?: () => void;
    errorMessage?: string;
    onErrorClose?: () => void;
    errorRevision?: number;
    isCheckInPending?: boolean;
    hideFloorPlanAction?: boolean;
    /**
     * Phase 2 RBAC — the caller resolved `reservations` UPDATE.
     *
     * The floor-plan / assign action navigates to a route NESTED INSIDE
     * `<PermissionGuard resource='reservations' action={UPDATE}>` in
     * routes.tsx, so without this bit the button is a promise the route cannot
     * keep: a hostess (READ only) would click "view table on a floor" and land
     * on "No access".
     *
     * Defaults to `false` — fail-closed, like every other permission gate: a
     * caller that forgets to wire it loses an affordance, it never gains a dead
     * one.
     */
    canUpdateReservation?: boolean;
    /** Floor map of the reservation's event. */
    floorMapId?: string;
}

function ReservationDetails({reservation}: {reservation: ReservationDisplayData}) {
    const {tag, partySize, notes} = reservation;

    return (
        <>
            <DetailSection title='Guest'>
                <DetailRow label='Name' Icon={PersonOutlined}>{reservation.guestName}</DetailRow>
                <DetailRow label='Phone' Icon={PhoneOutlined}>{reservation.guestPhone}</DetailRow>
                <DetailRow label='Email' Icon={EmailOutlined}>{reservation.guestEmail}</DetailRow>
            </DetailSection>

            <DetailSection title='Reservation'>
                <DetailRow label='Date' Icon={CalendarMonthOutlined}>{reservation.date}</DetailRow>
                <DetailRow label='Time' Icon={AccessTimeOutlined}>{reservation.time}</DetailRow>
                <DetailRow label='Table' Icon={TableRestaurantOutlined}>
                    {reservation.status === 'waiting'
                        ? <Box component='span' sx={{color: 'warning.main', fontWeight: 600}}>Not assigned</Box>
                        : reservation.tableLabel}
                </DetailRow>
                {tag && (
                    <DetailRow label='Tag' Icon={LocalOfferOutlined}>
                        <ReservationTagChip tag={tag} />
                    </DetailRow>
                )}
                <DetailRow label='Party Size' Icon={PeopleOutlined}>{`${partySize} Guest${partySize !== 1 ? 's' : ''}`}</DetailRow>
                <DetailRow label='Status' Icon={CheckCircleOutlined}>
                    <ReservationStatusPill status={reservation.status} bookingType={reservation.bookingType} />
                </DetailRow>
                <DetailRow label='Creator' Icon={PersonAddAltOutlined}>{reservation.creatorName}</DetailRow>
                <DetailRow label='Created at' Icon={EventAvailableOutlined}>{formatDateTime(reservation.createdAt)}</DetailRow>
            </DetailSection>

            <DetailSection title='Notes'>
                <Typography
                    variant='body2'
                    sx={{py: 0.5, overflowWrap: 'anywhere', ...(notes ? {} : {color: 'textMuted', fontStyle: 'italic'})}}
                >
                    {notes || 'No notes'}
                </Typography>
            </DetailSection>
        </>
    );
}

function ReservationDetailModal({
    open,
    reservation,
    onClose,
    onEdit,
    onDelete,
    onCheckIn,
    onAdd,
    onAssignTable,
    onViewTable,
    errorMessage,
    onErrorClose,
    errorRevision,
    isCheckInPending = false,
    hideFloorPlanAction = false,
    canUpdateReservation = false,
    floorMapId,
}: ReservationDetailModalProps): React.JSX.Element {

    const navigate = useNavigate();

    if (!reservation) return <></>;

    const isCheckedIn = reservation.status === 'checked_in';
    const isWaitList = reservation.status === 'waiting';
    const isService = reservation.bookingType === 'service';
    const canCheckIn = isService
        ? isServiceReserved(reservation.status, reservation.bookingType) && Boolean(reservation.tableId)
        : !isCheckedIn && !isWaitList;
    const showFloorPlanAction = !hideFloorPlanAction &&
        (onViewTable || (canUpdateReservation && (onAssignTable || isWaitList || Boolean(reservation.tableId && floorMapId))));

    const handleViewFloorPlan = () => {
        if (onViewTable) {
            onViewTable();

            return;
        }

        // Defence in depth behind the render gate: both destinations are
        // UPDATE-gated routes, so a caller that renders the button anyway must
        // not reach a "No access" page either.
        if (!canUpdateReservation) return;

        if (onAssignTable) {
            onAssignTable();

            return;
        }

        const tableId = reservation.tableId;

        if (isWaitList) {
            navigate(`/operations/reservations/assign/${reservation.id}`);

            return;
        }

        if (!tableId || !floorMapId) return;
        navigate(`/operations/reservations/${reservation.eventId}/floors/${floorMapId}/tables/${tableId}/edit`);
    };

    // Floor plan and Edit stay on the left; Delete, Close and Check on the right.
    const actions = (
        <>
            {showFloorPlanAction && (
                <Tooltip
                    title={!onViewTable && (onAssignTable || isWaitList) ? 'Assign reservation to a table' : 'View table on a floor.'}
                    arrow
                    placement='top-end'
                >
                    <Button
                        variant='outlined'
                        color={isWaitList ? 'warning' : 'primary'}
                        onClick={handleViewFloorPlan}
                        {...(onViewTable ? {'aria-label': isService ? 'View table on floor' : 'View table on a floor'} : onAssignTable ? {'aria-label': 'Assign table'} : {})}
                        disabled={isCheckInPending}
                        size='small'
                        sx={{...(isWaitList ? formButtonSx : detailCloseButtonSx), minWidth: 44, px: 1, mr: onEdit ? 0 : 'auto'}}
                    >
                        <TableRestaurantOutlined sx={{fontSize: 22}} />
                    </Button>
                </Tooltip>
            )}
            {onAdd && (
                <Tooltip title='Book this table for another time' arrow placement='top-start'>
                    <Button
                        variant='outlined'
                        onClick={onAdd}
                        disabled={isCheckInPending}
                        aria-label='Add reservation'
                        size='small'
                        sx={{...formButtonSx, minWidth: 44, px: 1, mr: onEdit ? 0 : 'auto'}}
                    >
                        <AddOutlined sx={{fontSize: 22}} />
                    </Button>
                </Tooltip>
            )}
            {onEdit && (
                <Button
                    variant='outlined'
                    color='warning'
                    onClick={onEdit}
                    disabled={isCheckInPending}
                    aria-label='Edit reservation'
                    size='small'
                    sx={{...formButtonSx, px: {xs: 1.5, sm: 2}, mr: 'auto'}}
                >
                    <EditOutlined sx={{fontSize: 18, mr: 1}} />
                    <Box component='span' sx={{display: {sm: 'inline'}}}>
                        Edit
                    </Box>
                </Button>
            )}
            {onDelete && (
                <Button
                    variant='outlined'
                    color='error'
                    size='small'
                    onClick={onDelete}
                    disabled={isCheckInPending}
                    aria-label='Delete reservation'
                    sx={{...formButtonSx, minWidth: 44, px: {xs: 1, sm: 2}}}
                >
                    <DeleteOutlined sx={{fontSize: 20, mr: {sm: 1}}} />
                    {/* A phone has no room for a fourth label. */}
                    <Box component='span' sx={{display: {xs: 'none', sm: 'inline'}}}>Delete</Box>
                </Button>
            )}
            <Button
                size='small'
                onClick={onClose}
                variant='outlined'
                disabled={isCheckInPending}
                sx={{...detailCloseButtonSx, px: {xs: 1.5, sm: 3}}}
            >
                Close
            </Button>
            {onCheckIn && canCheckIn && (
                <Button
                    onClick={() => onCheckIn(reservation.id)}
                    variant='outlined'
                    color='success'
                    size='small'
                    disabled={isCheckInPending}
                    startIcon={<CheckCircleOutlined />}
                    sx={{...detailCheckInButtonSx, px: {xs: 1.5, sm: 2}}}
                >
                    {isCheckInPending ? 'Checking...' : 'Check'}
                </Button>
            )}
        </>
    );

    return (
        <DetailsDialog
            open={open}
            title='Reservation Details'
            closeLabel='Dismiss details'
            busy={isCheckInPending}
            onClose={onClose}
            actions={actions}
        >
            {errorMessage && <ErrorBanner message={errorMessage} onClose={onErrorClose} resetKey={errorRevision} />}
            <ReservationDetails reservation={reservation} />
        </DetailsDialog>
    );
}

export default ReservationDetailModal;
