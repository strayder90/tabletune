import {Box, Typography} from '@mui/material';
import {ChevronRight} from '@mui/icons-material';

import type {ReservationDisplayData} from '@modules/reservations/types';
import {STATUS_STYLE, TAG_COLORS, TAG_BG_COLORS} from '@modules/reservations/types';

interface ReservationCardProps {
    reservation: ReservationDisplayData;
    onClick: () => void;
}

function ReservationCard({
    reservation,
    onClick,
}: ReservationCardProps): React.JSX.Element {
    const statusKey = reservation.status as keyof typeof STATUS_STYLE;
    const statusStyle = STATUS_STYLE[statusKey] ?? STATUS_STYLE.pending;
    const tagColor = reservation.tag ? (TAG_COLORS[reservation.tag] || '#9E9E9E') : undefined;
    const tagBg = reservation.tag ? (TAG_BG_COLORS[reservation.tag] || 'rgba(158, 158, 158, 0.10)') : undefined;

    return (
        <Box
            onClick={onClick}
            sx={{
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                gap: 2,
                p: 2,
                pr: 5,
                borderRadius: 2.5,
                bgcolor: 'background.paper',
                border: '1px solid',
                borderColor: 'rgba(91, 140, 255, 0.15)',
                cursor: 'pointer',
                transition: 'border-color 0.25s ease, box-shadow 0.25s ease',
                boxShadow: '0 4px 20px rgba(91, 140, 255, 0.08)',
                '&:hover': {
                    borderColor: 'rgba(91, 140, 255, 0.35)',
                    boxShadow: '0 6px 28px rgba(91, 140, 255, 0.18)',
                    transform: 'translateY(-1px)',
                },
                '&::before': {
                    content: '""',
                    position: 'absolute',
                    inset: 0,
                    borderRadius: 'inherit',
                    padding: '1px',
                    background:
                        'linear-gradient(135deg, rgba(91,140,255,0.12), rgba(124,92,252,0.08))',
                    WebkitMask:
                        'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                    WebkitMaskComposite: 'xor',
                    maskComposite: 'exclude',
                    pointerEvents: 'none',
                },
            }}
        >
            {/* Time — left */}
            <Box sx={{flexShrink: 0, textAlign: 'center', minWidth: 52}}>
                <Typography
                    variant='body1'
                    sx={{
                        fontWeight: 700,
                        fontSize: '1rem',
                        color: 'text.secondary',
                        lineHeight: 1.2,
                    }}
                >
                    {reservation.time}
                </Typography>
            </Box>

            {/* Center content */}
            <Box sx={{flex: 1, minWidth: 0}}>
                {/* Guest name */}
                <Typography
                    variant='body1'
                    sx={{
                        fontWeight: 700,
                        fontSize: '0.95rem',
                        color: 'text.primary',
                        mb: 0.25,
                    }}
                >
                    {reservation.guestName}
                </Typography>

                {/* Party size */}
                <Typography
                    variant='body2'
                    sx={{
                        color: 'rgba(255,255,255,0.4)',
                        fontSize: '0.75rem',
                        mb: 0.75,
                    }}
                >
                    {reservation.partySize} Guest{reservation.partySize !== 1 ? 's' : ''}
                </Typography>

                {/* Tag */}
                {reservation.tag && (
                    <Box
                        sx={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            px: 0.75,
                            py: 0.2,
                            borderRadius: 1,
                            bgcolor: tagBg,
                        }}
                    >
                        <Typography
                            variant='caption'
                            sx={{
                                fontWeight: 600,
                                fontSize: '0.6rem',
                                color: tagColor,
                                textTransform: 'uppercase',
                                lineHeight: 1.4,
                            }}
                        >
                            {reservation.tag}
                        </Typography>
                    </Box>
                )}
            </Box>

            {/* Status badge — right */}
            <Box sx={{flexShrink: 0}}>
                <Box
                    sx={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 0.6,
                        px: 1.25,
                        py: 0.4,
                        borderRadius: 1.5,
                        bgcolor: statusStyle.bg,
                    }}
                >
                    <Box
                        sx={{
                            width: 7,
                            height: 7,
                            borderRadius: '50%',
                            bgcolor: statusStyle.dot,
                            flexShrink: 0,
                            boxShadow: `0 0 4px ${statusStyle.dot}40`,
                        }}
                    />
                    <Typography
                        variant='caption'
                        sx={{
                            fontWeight: 600,
                            fontSize: '0.65rem',
                            letterSpacing: '0.3px',
                            color: statusStyle.dot,
                            textTransform: 'uppercase',
                            lineHeight: 1,
                        }}
                    >
                        {statusStyle.label}
                    </Typography>
                </Box>
            </Box>

            <ChevronRight
                sx={{
                    position: 'absolute',
                    right: 12,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    fontSize: 22,
                    color: 'text.disabled',
                    opacity: 0.6,
                }}
            />
        </Box>
    );
}

export default ReservationCard;
