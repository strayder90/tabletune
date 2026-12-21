import {useNavigate} from 'react-router-dom';
import {
    Box,
    Button,
    Chip,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    IconButton,
    LinearProgress,
    Stack,
    Tooltip,
    Typography,
} from '@mui/material';
import {
    AccessTimeOutlined,
    CalendarMonthOutlined,
    CheckCircleOutlined,
    Close, DateRange,
    EditOutlined,
    EmailOutlined,
    LocalOfferOutlined,
    PeopleOutlined,
    PersonOutlined,
    PhoneOutlined,
    TableRestaurantOutlined,
} from '@mui/icons-material';
import type {Theme} from '@mui/material';

import {dialogPaperSx, dialogSlotProps} from '@constants';
import ErrorBanner, {TABLE_CONFLICT_MESSAGE} from '@modules/app/components/ErrorBanner';
import {formatDateTime} from '@utils/date-utils';
import type {ReservationDisplayData} from '@modules/reservations/types';
import {STATUS_STYLE, TAG_COLORS, TAG_BG_COLORS} from '@modules/reservations/types';

/**
 * Read-only reservation detail.
 *
 * `onEdit` and `onCheckIn` are both optional and each hides its own action.
 * That is what makes the modal safe for a read-only operator: omitting the
 * callbacks (reservations without the UPDATE bit) yields a genuinely
 * view-only modal rather than buttons that fail on click.
 */
interface ReservationDetailModalProps {
    open: boolean;
    reservation: ReservationDisplayData | null;
    onClose: () => void;
    onEdit?: () => void;
    onCheckIn?: (id: string) => void;
    onAddForTable?: () => void;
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
    floorMapId?: string; // NEW — floor map doc ID for the reservation's event
}

function InfoRow({
    label,
    value,
    icon: Icon,
}: {
    label: string;
    value: string | React.ReactNode;
    icon?: React.ElementType;
}): React.JSX.Element {
    return (
        <Box sx={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 0.5}}>
            <Box sx={{display: 'flex', alignItems: 'center', gap: 0.8}}>
                {Icon && <Icon sx={{fontSize: 16, color: 'text.disabled'}} />}
                <Typography variant='caption' color='text.disabled'>
                    {label}
                </Typography>
            </Box>
            {typeof value === 'string' ? (
                <Typography variant='caption' color='text.primary' sx={{textAlign: 'right'}}>
                    {value}
                </Typography>
            ) : (
                value
            )}
        </Box>
    );
}

function ReservationDetailModal({
    open,
    reservation,
    onClose,
    onEdit,
    onCheckIn,
    onAddForTable,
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

    const statusKey = reservation.status as keyof typeof STATUS_STYLE;
    const serviceReserved = reservation.bookingType === 'service' && ['confirmed', 'pending', 'arrived', 'waiting'].includes(statusKey);
    const statusStyle = serviceReserved
        ? {label: 'Reserved', dot: '#3b82f6', bg: 'rgba(59, 130, 246, 0.12)'}
        : STATUS_STYLE[statusKey] ?? STATUS_STYLE.pending;
    const isCheckedIn = statusKey === 'checked_in';
    const isWaitList = statusKey === 'waiting';
    const StatusIcon = isCheckedIn ? CheckCircleOutlined : AccessTimeOutlined;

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

    return (
        <Dialog
            open={open}
            onClose={() => {
                if (!isCheckInPending) onClose();
            }}
            maxWidth='xs'
            fullWidth
            slotProps={{
                ...dialogSlotProps,
                paper: {
                    sx: (theme: Theme) => ({
                        ...dialogPaperSx(theme),
                        borderRadius: 2,
                        bgcolor: 'background.paper',
                        maxHeight: {xs: '75dvh', sm: 'none'},
                        m: {xs: 1, sm: 2},
                    }),
                },
            }}
        >
            {isCheckInPending && (
                <LinearProgress sx={{position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10}} />
            )}
            <DialogTitle>
                <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                    <Typography variant='h6' sx={{fontWeight: 400}}>
                        Reservation Details
                    </Typography>
                    <IconButton
                        onClick={onClose}
                        size='small'
                        disabled={isCheckInPending}
                        sx={{color: 'text.secondary'}}
                    >
                        <Close fontSize='small' />
                    </IconButton>
                </Box>
            </DialogTitle>
            <Divider sx={{borderColor: 'rgba(255, 255, 255, 0.08)'}} />
            <DialogContent>
                <Stack spacing={1.5}>
                    {errorMessage && (errorMessage === TABLE_CONFLICT_MESSAGE && onErrorClose
                        ? <ErrorBanner message={errorMessage} onClose={onErrorClose} resetKey={errorRevision} />
                        : <Typography role='alert' color='error'>{errorMessage}</Typography>)}
                    {/* Guest Section */}
                    <Box>
                        <Typography variant='overline' sx={{fontSize: '0.65rem', color: 'text.disabled', mb: 0.5, display: 'block'}}>
                            Guest
                        </Typography>
                        <Stack spacing={0.25}>
                            <InfoRow label='Name' value={reservation.guestName} icon={PersonOutlined} />
                            <InfoRow label='Phone' value={reservation.guestPhone} icon={PhoneOutlined} />
                            <InfoRow label='Email' value={reservation.guestEmail} icon={EmailOutlined} />
                        </Stack>
                    </Box>

                    <Divider sx={{borderColor: 'rgba(255, 255, 255, 0.08)'}} />

                    {/* Reservation Section */}
                    <Box>
                        <Typography variant='overline' sx={{fontSize: '0.65rem', color: 'text.disabled', mb: 0.5, display: 'block'}}>
                            Reservation
                        </Typography>
                        <Stack spacing={0.25}>
                            <InfoRow label='Date' value={reservation.date} icon={CalendarMonthOutlined} />
                            <InfoRow label='Time' value={reservation.time} icon={AccessTimeOutlined} />
                            <InfoRow
                                label='Table'
                                icon={TableRestaurantOutlined}
                                value={
                                    isWaitList ? (
                                        <Typography variant='body2' sx={{color: '#FF9800', fontWeight: 600, textAlign: 'right'}}>
                                            Not assigned
                                        </Typography>
                                    ) : (
                                        reservation.tableLabel
                                    )
                                }
                            />
                            {reservation.tag && (
                                <InfoRow
                                    label='Tag'
                                    icon={LocalOfferOutlined}
                                    value={
                                        <Chip
                                            label={reservation.tag}
                                            size='small'
                                            sx={{
                                                height: 20,
                                                fontSize: '0.6rem',
                                                fontWeight: 600,
                                                textTransform: 'uppercase',
                                                color: TAG_COLORS[reservation.tag] || '#9E9E9E',
                                                bgcolor: TAG_BG_COLORS[reservation.tag] || 'rgba(158, 158, 158, 0.10)',
                                                '& .MuiChip-label': {px: 0.75},
                                            }}
                                        />
                                    }
                                />
                            )}
                            <InfoRow label='Party Size' value={`${reservation.partySize} Guest${reservation.partySize !== 1 ? 's' : ''}`} icon={PeopleOutlined} />
                            <InfoRow
                                label='Status'
                                icon={StatusIcon}
                                value={
                                    <Box
                                        sx={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: 0.5,
                                            px: 1,
                                            py: 0.25,
                                            borderRadius: 1,
                                            bgcolor: statusStyle.bg,
                                        }}
                                    >
                                        <Box sx={{width: 6, height: 6, borderRadius: '50%', bgcolor: statusStyle.dot}} />
                                        <Typography variant='caption' sx={{fontWeight: 600, fontSize: '0.65rem', color: statusStyle.dot, textTransform: 'uppercase', lineHeight: 1.5}}>
                                            {statusStyle.label}
                                        </Typography>
                                    </Box>
                                }
                            />
                            <InfoRow label='Creator' value={`${reservation.creatorName}`} icon={PeopleOutlined} />
                            <InfoRow label='Created at' value={`${formatDateTime(reservation.createdAt)}`} icon={DateRange} />
                        </Stack>
                    </Box>

                    <Divider sx={{borderColor: 'rgba(255, 255, 255, 0.08)'}} />

                    {/* Special Requests Section */}
                    <Box>
                        <Typography variant='overline' sx={{fontSize: '0.65rem', color: 'text.disabled', mb: 0.5, display: 'block'}}>
                            Special Requests
                        </Typography>
                        {reservation.notes ? (
                            <Typography variant='body2' sx={{color: 'text.secondary', fontSize: '0.85rem'}}>
                                {reservation.notes}
                            </Typography>
                        ) : (
                            <Typography variant='body2' sx={{color: 'rgba(255,255,255,0.25)', fontStyle: 'italic', fontSize: '0.85rem'}}>
                                No special requests
                            </Typography>
                        )}
                    </Box>
                </Stack>
            </DialogContent>
            <Divider sx={{borderColor: 'rgba(255, 255, 255, 0.08)'}} />
            <DialogActions sx={{
                px: 3,
                pb: 2,
                pt: 1.5,
                borderTop: '1px solid',
                borderColor: 'rgba(255, 255, 255, 0.22)',
            }}>
                {onAddForTable && <Button onClick={onAddForTable} disabled={isCheckInPending}>Add reservation</Button>}
                {/* Footer layout: [floor-plan/assign (mr:auto → left)] [Edit (mr:auto → left)] ... [Close] [Check In (right)]
                    Check In is OUTLINED, like Close and Edit beside it — one contained
                    green pill among three outlined controls read as a different,
                    higher-emphasis action than it is (it is the same UPDATE-gated
                    status change as Edit, and it stays disabled while pending). */}
                {!hideFloorPlanAction && (onViewTable || (canUpdateReservation && (onAssignTable || isWaitList || Boolean(reservation.tableId && floorMapId)))) && (
                    <Tooltip
                        title={onViewTable ? 'View table on a floor.' : onAssignTable || isWaitList ? 'Assign reservation to a table' : 'View table on a floor.'}
                        arrow
                        placement='top-end'
                    >
                        <Button
                            variant='outlined'
                            onClick={handleViewFloorPlan}
                            {...(onViewTable ? {'aria-label': reservation.bookingType === 'service' ? 'View table on floor' : 'View table on a floor'} : onAssignTable ? {'aria-label': 'Assign table'} : {})}
                            disabled={isCheckInPending}
                            size='small'
                            sx={{
                                mr: 'auto',
                                ml: 0.5,
                                minWidth: 44,
                                px: 1,
                                py: 0.5,
                                textTransform: 'none',
                                fontWeight: 600,
                                borderColor: isWaitList ? '#FF9800' : 'rgba(255,255,255,0.5)',
                                color: isWaitList ? '#FF9800' : 'text.secondary',
                                '&:hover': {
                                    borderColor: isWaitList ? '#FFB74D' : 'primary.main',
                                    color: isWaitList ? '#FFB74D' : 'primary.main',
                                    bgcolor: isWaitList ? 'rgba(255, 152, 0, 0.08)' : 'action.hover',
                                },
                            }}
                        >
                            <TableRestaurantOutlined sx={{fontSize: 22}} />
                        </Button>
                    </Tooltip>
                )}
                {onEdit && (
                    <Button
                        variant='outlined'
                        onClick={onEdit}
                        disabled={isCheckInPending}
                        aria-label='Edit reservation'
                        size='small'
                        sx={{
                            mr: 'auto',
                            minWidth: 44,
                            px: 1.5,
                            textTransform: 'none',
                            fontWeight: 600,
                            gap: {sm: 1},
                            borderColor: '#FF9800',
                            color: '#FF9800',
                            '&:hover': {
                                borderColor: '#FFB74D',
                                color: '#FFB74D',
                                bgcolor: 'rgba(255, 152, 0, 0.08)',
                            },
                        }}
                    >
                        <EditOutlined sx={{fontSize: 15, mr: 1}} />
                        <Box component='span' sx={{display: {sm: 'inline'}}}>
                            Edit
                        </Box>
                    </Button>
                )}
                <Button size='small' onClick={onClose} variant='outlined' disabled={isCheckInPending} sx={{textTransform: 'none', fontWeight: 600}}>
                    Close
                </Button>
                {onCheckIn && (reservation.bookingType === 'service'
                    ? serviceReserved && Boolean(reservation.tableId) : !isCheckedIn && !isWaitList) && (
                    <Button
                        onClick={() => onCheckIn(reservation.id)}
                        variant='outlined'
                        color='success'
                        size='small'
                        disabled={isCheckInPending}
                        startIcon={<CheckCircleOutlined />}
                        sx={{textTransform: 'none', fontWeight: 400}}
                    >
                        {isCheckInPending ? 'Checking...' : 'Check'}
                    </Button>
                )}
            </DialogActions>
        </Dialog>
    );
}

export default ReservationDetailModal;
