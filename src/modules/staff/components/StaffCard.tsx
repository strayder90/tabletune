import type {ReactNode} from 'react';
import {Avatar, Box, Button, Card, Divider, IconButton, Stack, Typography} from '@mui/material';
import type {SvgIconComponent} from '@mui/icons-material';
import {ChevronRight, EmailOutlined, StorefrontOutlined, VisibilityOutlined} from '@mui/icons-material';
import {ConciergeBell, Crown, ShieldHalf, UserRound} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';

import type {StaffMember, StaffRole} from '@modules/staff/types';
import {STAFF_ROLE_LABELS} from '@modules/staff/types';
import {STATUS_STYLE} from '@modules/staff/styles/staffColors';

interface StaffCardProps {
    member: StaffMember;
    /** Omitted when the viewer lacks the staff UPDATE bit. */
    onEdit?: (member: StaffMember) => void;
    onViewDetails: (member: StaffMember) => void;
}

const ROLE_ICONS: Record<StaffRole, LucideIcon> = {
    venue_owner: Crown,
    manager: ShieldHalf,
    hostess: ConciergeBell,
    staff: UserRound,
};

function getInitials(firstName: string, lastName: string): string {
    return (firstName.charAt(0) + lastName.charAt(0)).toUpperCase();
}

function DetailRow({Icon, children}: {Icon: SvgIconComponent; children: ReactNode}) {
    return (
        <Stack direction='row' spacing={1.5} sx={{alignItems: 'center'}}>
            <Icon sx={{fontSize: 20, color: 'secondary.light'}} />
            <Typography variant='body2' sx={{color: 'text.secondary', minWidth: 0, overflowWrap: 'anywhere'}}>{children}</Typography>
        </Stack>
    );
}

function StaffCard({member, onEdit, onViewDetails}: StaffCardProps): React.JSX.Element {
    const name = `${member.firstName} ${member.lastName}`;
    const status = STATUS_STYLE[member.status];
    const RoleIcon = ROLE_ICONS[member.role] ?? UserRound;

    return (
        <Card
            sx={({palette}) => ({
                position: 'relative',
                p: 2,
                pl: 2.5,
                borderRadius: '16px',
                border: `1px solid ${palette.borderPrimary}`,
                background: `linear-gradient(150deg, ${palette.backgroundSurfaceLight}, ${palette.backgroundSurface} 70%)`,
                cursor: 'pointer',
                '&::before': {content: '""', position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, background: palette.gradientPrimary},
                '&:hover': {borderColor: palette.primary.main},
            })}
            // Tap target follows the permission: edit when the staff UPDATE
            // bit is present, the READ-gated details view otherwise, so the
            // card is never a dead click for a read-only viewer.
            onClick={() => (onEdit ? onEdit(member) : onViewDetails(member))}
        >
            <Stack direction='row' spacing={2} sx={{alignItems: 'center'}}>
                <Avatar sx={{width: 56, height: 56, fontSize: '1.2rem', fontWeight: 700, color: 'common.white', background: ({palette}) => palette.gradientPrimary}}>
                    {getInitials(member.firstName, member.lastName)}
                </Avatar>
                <Box sx={{flex: 1, minWidth: 0}}>
                    <Typography sx={{fontWeight: 700, fontSize: '1.15rem', lineHeight: 1.3, overflowWrap: 'anywhere'}}>{name}</Typography>
                    <Stack direction='row' spacing={1} sx={{alignItems: 'center', mt: 0.5, color: 'secondary.light'}}>
                        <RoleIcon size={18} aria-hidden />
                        <Typography variant='body2' sx={{color: 'text.secondary'}}>{STAFF_ROLE_LABELS[member.role]}</Typography>
                    </Stack>
                </Box>
                {/* No handler of its own: the click bubbles to the card. */}
                <IconButton
                    aria-label={`${onEdit ? 'Edit' : 'Open'} ${name}`}
                    sx={{alignSelf: 'flex-start', width: 44, height: 44, borderRadius: '12px', border: 1, borderColor: 'borderPrimary', bgcolor: 'glassBackground', color: 'text.primary'}}
                >
                    <ChevronRight />
                </IconButton>
            </Stack>

            <Divider sx={{my: 1.75}} />

            <Stack spacing={1}>
                <DetailRow Icon={EmailOutlined}>{member.email}</DetailRow>
                <DetailRow Icon={StorefrontOutlined}>{member.venueNames?.join(', ') || '—'}</DetailRow>
            </Stack>

            <Stack direction='row' sx={{justifyContent: 'space-between', alignItems: 'center', mt: 1.5, gap: 1}}>
                <Stack direction='row' spacing={1} sx={{alignItems: 'center', px: 1.5, py: 0.5, borderRadius: '999px', bgcolor: status.bg, color: status.text}}>
                    <Box sx={{width: 8, height: 8, borderRadius: '50%', bgcolor: status.dot}} />
                    <Typography variant='caption' sx={{fontWeight: 700, textTransform: 'uppercase', color: 'inherit'}}>{status.label}</Typography>
                </Stack>
                <Button
                    variant='outlined'
                    startIcon={<VisibilityOutlined />}
                    onClick={(event) => {
                        event.stopPropagation();
                        onViewDetails(member);
                    }}
                    sx={{
                        minHeight: 44, px: 1.75, borderRadius: '12px', textTransform: 'none', whiteSpace: 'nowrap',
                        color: 'text.primary', borderColor: 'borderLight', '& .MuiButton-startIcon': {color: 'secondary.light'},
                    }}
                >
                    View Details
                </Button>
            </Stack>
        </Card>
    );
}

export default StaffCard;
