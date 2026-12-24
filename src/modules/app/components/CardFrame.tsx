import type {ReactNode} from 'react';
import {Box} from '@mui/material';
import {alpha} from '@mui/material/styles';

interface CardFrameProps {
    /** Draws the left edge, the border and the glow, usually the status colour. */
    accentColor: string;
    onClick?: () => void;
    children: ReactNode;
}

/** Frame of a list card, shared by events and reservations. */
function CardFrame({accentColor, onClick, children}: CardFrameProps) {
    return (
        <Box
            onClick={onClick}
            sx={{
                position: 'relative',
                display: 'flex',
                flexDirection: 'column',
                gap: 1.5,
                p: 2,
                pl: 2.5,
                overflow: 'hidden',
                borderRadius: '20px',
                border: 1,
                borderColor: alpha(accentColor, 0.28),
                bgcolor: 'backgroundSurface',
                boxShadow: `0 8px 24px ${alpha(accentColor, 0.08)}`,
                cursor: onClick ? 'pointer' : 'default',
                transition: 'transform 200ms ease, box-shadow 200ms ease, border-color 200ms ease',
                WebkitTapHighlightColor: 'transparent',
                '&::before': {
                    content: '""',
                    position: 'absolute',
                    inset: '0 auto 0 0',
                    width: 4,
                    bgcolor: accentColor,
                    boxShadow: `0 0 8px ${alpha(accentColor, 0.3)}`,
                },
                ...(onClick && {
                    '&:hover': {
                        transform: 'translateY(-2px)',
                        borderColor: accentColor,
                        boxShadow: `0 12px 32px ${alpha(accentColor, 0.16)}`,
                    },
                }),
            }}
        >
            {children}
        </Box>
    );
}

export default CardFrame;
