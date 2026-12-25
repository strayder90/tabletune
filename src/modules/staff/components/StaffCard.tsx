import type {ReactNode} from 'react';
import {Button, Card, Divider, IconButton, Stack, Typography} from '@mui/material';
import type {SvgIconComponent} from '@mui/icons-material';
import ChevronRight from '@mui/icons-material/ChevronRight';
import EmailOutlined from '@mui/icons-material/EmailOutlined';
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';

import type {StaffMember} from '@modules/staff/types';
import StaffAvatar from '@modules/staff/components/StaffAvatar';
import StaffRoleLabel from '@modules/staff/components/StaffRoleLabel';
import StaffStatusPill from '@modules/staff/components/StaffStatusPill';

interface StaffCardProps {
    member: StaffMember;
    /** Omitted when the viewer lacks the staff UPDATE bit. */
    onEdit?: (member: StaffMember) => void;
    onViewDetails: (member: StaffMember) => void;
}

function DetailRow({Icon, children}: {Icon: SvgIconComponent; children: ReactNode}) {
    return (
        <Stack direction='row' spacing={1.5} sx={{alignItems: 'center'}}>
            <Icon sx={{fontSize: 20, color: 'text.primary'}} />
            <Typography variant='body2' sx={{color: 'text.secondary', minWidth: 0, overflowWrap: 'anywhere'}}>{children}</Typography>
        </Stack>
    );
}

function StaffCard({member, onEdit, onViewDetails}: StaffCardProps): React.JSX.Element {
    const name = `${member.firstName} ${member.lastName}`;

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
                <StaffAvatar firstName={member.firstName} lastName={member.lastName} />
                <Stack spacing={0.5} sx={{flex: 1, minWidth: 0}}>
                    <Typography sx={{fontWeight: 700, fontSize: '1.15rem', lineHeight: 1.3, overflowWrap: 'anywhere'}}>{name}</Typography>
                    <StaffRoleLabel role={member.role} customRole={member.customRole} />
                </Stack>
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
                <StaffStatusPill status={member.status} />
                <Button
                    variant='outlined'
                    startIcon={<VisibilityOutlined />}
                    onClick={(event) => {
                        event.stopPropagation();
                        onViewDetails(member);
                    }}
                    sx={{
                        minHeight: 44, px: 1.75, borderRadius: '12px', textTransform: 'none', whiteSpace: 'nowrap',
                        color: 'text.primary', borderColor: 'borderLight', '& .MuiButton-startIcon': {color: 'text.primary'},
                    }}
                >
                    View Details
                </Button>
            </Stack>
        </Card>
    );
}

export default StaffCard;
