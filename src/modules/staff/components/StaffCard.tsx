import {Avatar, Box, Button, Card, CardContent, Stack, Typography} from '@mui/material';
import {ChevronRight, EmailOutlined, StorefrontOutlined} from '@mui/icons-material';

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

interface StaffCardProps {
    member: StaffMember;
    onEdit: (member: StaffMember) => void;
    onViewDetails: (member: StaffMember) => void;
}

function getInitials(firstName: string, lastName: string): string {
    return (firstName.charAt(0) + lastName.charAt(0)).toUpperCase();
}

function StaffCard({member, onEdit, onViewDetails}: StaffCardProps): React.JSX.Element {
    const initials = getInitials(member.firstName, member.lastName);
    const avatarColor = ROLE_AVATAR_COLORS[member.role] ?? '#9E9E9E';

    return (
        <Card
            sx={{
                bgcolor: 'background.paper',
                borderRadius: 2,
                border: '1px solid',
                borderColor: 'divider',
                cursor: 'pointer',
                '&:hover': {borderColor: 'primary.main'},
            }}
            onClick={() => onEdit(member)}
        >
            <CardContent sx={{p: 2, '&:last-child': {pb: 2}}}>
                {/* Header */}
                <Box sx={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5}}>
                    <Box sx={{display: 'flex', alignItems: 'center', gap: 1.5}}>
                        <Avatar
                            sx={{
                                width: 40,
                                height: 40,
                                fontSize: '0.85rem',
                                fontWeight: 600,
                                bgcolor: avatarColor,
                            }}
                        >
                            {initials}
                        </Avatar>
                        <Box>
                            <Typography variant='subtitle2' sx={{fontWeight: 600, color: 'text.primary'}}>
                                {member.firstName} {member.lastName}
                            </Typography>
                            <Typography variant='caption' color='text.secondary'>
                                {STAFF_ROLE_LABELS[member.role]}
                            </Typography>
                        </Box>
                    </Box>
                    <ChevronRight sx={{color: 'text.disabled', fontSize: 20, flexShrink: 0, mt: 0.25}} />
                </Box>

                {/* Content */}
                <Stack spacing={0.5} sx={{mb: 1.5}}>
                    <Box sx={{display: 'flex', alignItems: 'center', gap: 0.75}}>
                        <EmailOutlined sx={{fontSize: 14, color: 'text.disabled'}} />
                        <Typography variant='caption' color='text.disabled'>
                            {member.email}
                        </Typography>
                    </Box>
                    <Box sx={{display: 'flex', alignItems: 'center', gap: 0.75}}>
                        <StorefrontOutlined sx={{fontSize: 14, color: 'text.disabled'}} />
                        <Typography variant='caption' color='text.disabled'>
                            {member.venueName || '—'}
                        </Typography>
                    </Box>
                </Stack>

                {/* Footer */}
                <Box sx={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                    <Box
                        sx={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 0.5,
                            px: 1,
                            py: 0.25,
                            borderRadius: 1,
                            bgcolor: STATUS_STYLE[member.status].bg,
                        }}
                    >
                        <Box sx={{width: 6, height: 6, borderRadius: '50%', bgcolor: STATUS_STYLE[member.status].dot}} />
                        <Typography variant='caption' sx={{fontWeight: 600, fontSize: '0.65rem', color: STATUS_STYLE[member.status].text, textTransform: 'uppercase', lineHeight: 1.5}}>
                            {STATUS_STYLE[member.status].label}
                        </Typography>
                    </Box>
                    <Button
                        size='small'
                        variant='outlined'
                        onClick={(e) => {
                            e.stopPropagation();
                            onViewDetails(member);
                        }}
                    >
                        View Details
                    </Button>
                </Box>
            </CardContent>
        </Card>
    );
}

export default StaffCard;
