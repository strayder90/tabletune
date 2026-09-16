import {
    Avatar,
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    IconButton,
    Stack,
    Typography,
} from '@mui/material';
import {CalendarMonthOutlined, CheckCircleOutlined, Close as CloseIcon, EmailOutlined, StorefrontOutlined, PersonOutlined, BadgeOutlined, WorkOutlined} from '@mui/icons-material';

import {dialogSlotProps} from '@constants';
import {formatDateTime} from '@utils/date-utils';
import type {StaffMember} from '@modules/staff/types';
import {STAFF_ROLE_LABELS} from '@modules/staff/types';
import {STATUS_STYLE, ROLE_AVATAR_COLORS, ROLE_FALLBACK} from '@modules/staff/styles/staffColors';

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
                slotProps={dialogSlotProps}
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
                <DialogActions sx={{
                    px: 3,
                    pb: 2,
                    pt: 1.5,
                    borderTop: '1px solid',
                    borderColor: 'rgba(255, 255, 255, 0.22)',
                }}>
                    <Button onClick={onClose}>Close</Button>
                </DialogActions>
            </Dialog>
        );
    }

    const initials = getInitials(staff.firstName, staff.lastName);
    const avatarColor = ROLE_AVATAR_COLORS[staff.role] ?? ROLE_FALLBACK;
    const statusStyle = STATUS_STYLE[staff.status];

    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth='xs'
            fullWidth
            slotProps={dialogSlotProps}
            sx={{
                '& .MuiDialog-paper': {
                    maxHeight: {xs: '75dvh', sm: 'none'},
                    m: {xs: 1, sm: 2},
                },
            }}
        >
            <DialogTitle>
                <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5}}>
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
                    <IconButton onClick={onClose} size='small' sx={{color: 'text.disabled'}}>
                        <CloseIcon />
                    </IconButton>
                </Box>
            </DialogTitle>
            <Divider sx={{borderColor: 'rgba(255, 255, 255, 0.08)'}} />
            {/* cosmetic dialog spacing; not bottom-nav clearance */}
            <DialogContent sx={{pb: {xs: 1, sm: 2}}}>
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

                    <Divider sx={{borderColor: 'rgba(255, 255, 255, 0.08)'}} />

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
                                        {staff.venueNames && staff.venueNames.length > 1 ? 'Venues' : 'Venue'}
                                    </Typography>
                                </Box>
                                <Typography variant='body2' color='text.primary' sx={{textAlign: 'right'}}>
                                    {staff.venueNames?.join(', ') || '—'}
                                </Typography>
                            </Box>
                        </Stack>
                    </Box>

                    <Divider sx={{borderColor: 'rgba(255, 255, 255, 0.08)'}} />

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

                    <Divider sx={{borderColor: 'rgba(255, 255, 255, 0.08)'}} />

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
            <Divider sx={{borderColor: 'rgba(255, 255, 255, 0.08)'}} />
            <DialogActions sx={{
                px: 3,
                pb: 2,
                pt: 1.5,
                borderTop: '1px solid',
                borderColor: 'rgba(255, 255, 255, 0.22)',
            }}>
                <Button size='small' onClick={onClose} variant='outlined'>
                    Close
                </Button>
            </DialogActions>
        </Dialog>
    );
}

export default StaffDetailsModal;
