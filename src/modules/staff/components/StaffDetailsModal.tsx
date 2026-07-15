import {
    Avatar,
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    Stack,
    Typography,
} from '@mui/material';
import {CalendarMonthOutlined, EmailOutlined, StorefrontOutlined, PersonOutlined, BadgeOutlined, WorkOutlined, CheckCircleOutlined} from '@mui/icons-material';

import {formatDateTime} from '@utils/date-utils';

import type {StaffMember, StaffStatus} from '../types';
import {STAFF_ROLE_LABELS} from '../types';

const STATUS_STYLE: Record<StaffStatus, {dot: string; bg: string; label: string; text: string}> = {
    active: {dot: '#4CAF50', bg: 'rgba(76, 175, 80, 0.12)', label: 'Active', text: '#4CAF50'},
    pending: {dot: '#FFA726', bg: 'rgba(255, 167, 38, 0.12)', label: 'Pending', text: '#FFA726'},
    disabled: {dot: '#9E9E9E', bg: 'rgba(158, 158, 158, 0.10)', label: 'Disabled', text: '#9E9E9E'},
};

const ROLE_AVATAR_COLORS: Record<string, string> = {
    venue_owner: '#7C5CFC',
    manager: '#5B8CFF',
    hostess: '#FF6B9D',
    staff: '#4CAF50',
};

interface StaffDetailsModalProps {
    open: boolean;
    onClose: () => void;
    staff: StaffMember | null;
}

function getInitials(firstName: string, lastName: string): string {
    return (firstName.charAt(0) + lastName.charAt(0)).toUpperCase();
}

function InfoRow({label, value, icon: Icon}: {label: string; value: string; icon?: React.ElementType}): React.JSX.Element {
    return (
        <Box sx={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 0.75}}>
            <Box sx={{display: 'flex', alignItems: 'center', gap: 0.5}}>
                {Icon && <Icon sx={{fontSize: 14, color: 'text.disabled'}} />}
                <Typography variant='caption' color='text.disabled'>
                    {label}
                </Typography>
            </Box>
            <Typography variant='body2' color='text.primary' sx={{textAlign: 'right'}}>
                {value}
            </Typography>
        </Box>
    );
}

function StaffDetailsModal({open, onClose, staff}: StaffDetailsModalProps): React.JSX.Element {
    if (!staff) {
        return (
            <Dialog
                open={open}
                onClose={onClose}
                maxWidth='xs'
                fullWidth
                sx={{
                    '& .MuiDialog-paper': {
                        maxHeight: {xs: '75dvh', sm: 'none'},
                        m: {xs: 1, sm: 2},
                    },
                }}
            >
                <DialogContent>
                    <Typography variant='body2' color='text.secondary'>
                        No staff member selected.
                    </Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={onClose}>Close</Button>
                </DialogActions>
            </Dialog>
        );
    }

    const initials = getInitials(staff.firstName, staff.lastName);
    const avatarColor = ROLE_AVATAR_COLORS[staff.role] ?? '#9E9E9E';
    const statusStyle = STATUS_STYLE[staff.status];

    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth='xs'
            fullWidth
            sx={{
                '& .MuiDialog-paper': {
                    maxHeight: {xs: '75dvh', sm: 'none'},
                    m: {xs: 1, sm: 2},
                },
            }}
        >
            <DialogTitle>
                <Box sx={{display: 'flex', alignItems: 'center', gap: 1.5}}>
                    <Avatar
                        sx={{
                            width: 44,
                            height: 44,
                            fontSize: '0.95rem',
                            fontWeight: 600,
                            bgcolor: avatarColor,
                        }}
                    >
                        {initials}
                    </Avatar>
                    <Box>
                        <Typography variant='subtitle1' sx={{fontWeight: 600}}>
                            {staff.firstName} {staff.lastName}
                        </Typography>
                        <Typography variant='caption' color='text.secondary'>
                            {STAFF_ROLE_LABELS[staff.role]}
                        </Typography>
                    </Box>
                </Box>
            </DialogTitle>
            <Divider />
            <DialogContent sx={{pb: {xs: 7, sm: 3}}}>
                <Stack spacing={1.5}>
                    {/* Personal Info */}
                    <Box>
                        <Typography variant='overline' sx={{fontSize: '0.65rem', color: 'text.disabled', mb: 0.5, display: 'block'}}>
                            Personal Information
                        </Typography>
                        <Stack spacing={0.25}>
                            <InfoRow label='First Name' value={staff.firstName} icon={PersonOutlined} />
                            <InfoRow label='Last Name' value={staff.lastName} icon={BadgeOutlined} />
                        </Stack>
                    </Box>

                    <Divider />

                    {/* Contact & Role */}
                    <Box>
                        <Typography variant='overline' sx={{fontSize: '0.65rem', color: 'text.disabled', mb: 0.5, display: 'block'}}>
                            Contact & Role
                        </Typography>
                        <Stack spacing={0.25}>
                            <Box sx={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 0.75}}>
                                <Box sx={{display: 'flex', alignItems: 'center', gap: 0.5}}>
                                    <EmailOutlined sx={{fontSize: 14, color: 'text.disabled'}} />
                                    <Typography variant='caption' color='text.disabled'>
                                        Email
                                    </Typography>
                                </Box>
                                <Typography variant='body2' color='text.primary' sx={{textAlign: 'right'}}>
                                    {staff.email}
                                </Typography>
                            </Box>
                            <InfoRow label='Role' value={STAFF_ROLE_LABELS[staff.role]} icon={WorkOutlined} />
                            <Box sx={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 0.75}}>
                                <Box sx={{display: 'flex', alignItems: 'center', gap: 0.5}}>
                                    <StorefrontOutlined sx={{fontSize: 14, color: 'text.disabled'}} />
                                    <Typography variant='caption' color='text.disabled'>
                                        Venue
                                    </Typography>
                                </Box>
                                <Typography variant='body2' color='text.primary' sx={{textAlign: 'right'}}>
                                    {staff.venueName || '—'}
                                </Typography>
                            </Box>
                        </Stack>
                    </Box>

                    <Divider />

                    {/* Status */}
                    <Box>
                        <Typography variant='overline' sx={{fontSize: '0.65rem', color: 'text.disabled', mb: 0.5, display: 'block'}}>
                            Status
                        </Typography>
                        <Box sx={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 0.75}}>
                            <Box sx={{display: 'flex', alignItems: 'center', gap: 0.5}}>
                                <CheckCircleOutlined sx={{fontSize: 14, color: 'text.disabled'}} />
                                <Typography variant='caption' color='text.disabled'>
                                    Current Status
                                </Typography>
                            </Box>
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
                                <Typography variant='caption' sx={{fontWeight: 600, fontSize: '0.65rem', color: statusStyle.text, textTransform: 'uppercase', lineHeight: 1.5}}>
                                    {statusStyle.label}
                                </Typography>
                            </Box>
                        </Box>
                    </Box>

                    <Divider />

                    {/* Dates */}
                    <Box>
                        <Typography variant='overline' sx={{fontSize: '0.65rem', color: 'text.disabled', mb: 0.5, display: 'block'}}>
                            Dates
                        </Typography>
                        <Stack spacing={0.25}>
                            <Box sx={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 0.75}}>
                                <Box sx={{display: 'flex', alignItems: 'center', gap: 0.5}}>
                                    <CalendarMonthOutlined sx={{fontSize: 14, color: 'text.disabled'}} />
                                    <Typography variant='caption' color='text.disabled'>
                                        Created
                                    </Typography>
                                </Box>
                                <Typography variant='body2' color='text.primary' sx={{textAlign: 'right'}}>
                                    {formatDateTime(staff.createdAt)}
                                </Typography>
                            </Box>
                            <Box sx={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 0.75}}>
                                <Box sx={{display: 'flex', alignItems: 'center', gap: 0.5}}>
                                    <CalendarMonthOutlined sx={{fontSize: 14, color: 'text.disabled'}} />
                                    <Typography variant='caption' color='text.disabled'>
                                        Last Updated
                                    </Typography>
                                </Box>
                                <Typography variant='body2' color='text.primary' sx={{textAlign: 'right'}}>
                                    {formatDateTime(staff.updatedAt)}
                                </Typography>
                            </Box>
                            <Box sx={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 0.75}}>
                                <Box sx={{display: 'flex', alignItems: 'center', gap: 0.5}}>
                                    <CalendarMonthOutlined sx={{fontSize: 14, color: 'text.disabled'}} />
                                    <Typography variant='caption' color='text.disabled'>
                                        Created by
                                    </Typography>
                                </Box>
                                <Typography variant='body2' color='text.primary' sx={{textAlign: 'right'}}>
                                    {staff.createdBy || '—'}
                                </Typography>
                            </Box>
                            <Box sx={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 0.75}}>
                                <Box sx={{display: 'flex', alignItems: 'center', gap: 0.5}}>
                                    <CalendarMonthOutlined sx={{fontSize: 14, color: 'text.disabled'}} />
                                    <Typography variant='caption' color='text.disabled'>
                                        Updated by
                                    </Typography>
                                </Box>
                                <Typography variant='body2' color='text.primary' sx={{textAlign: 'right'}}>
                                    {staff.updatedBy || '—'}
                                </Typography>
                            </Box>
                        </Stack>
                    </Box>
                </Stack>
            </DialogContent>
            <Divider />
            <DialogActions>
                <Button onClick={onClose} variant='contained' sx={{textTransform: 'none', fontWeight: 600}}>
                    Close
                </Button>
            </DialogActions>
        </Dialog>
    );
}

export default StaffDetailsModal;
