import type {ReactNode} from 'react';
import {Box, ButtonBase} from '@mui/material';
import {alpha} from '@mui/material/styles';
import {Link} from 'react-router-dom';

interface CardFrameProps {
    /** Draws the left edge, the border and the glow, usually the status colour. */
    accentColor: string;
    onClick?: () => void;
    /** Makes the whole card one real button, for a card without buttons of its own. */
    asButton?: boolean;
    /** Makes the whole card a link. */
    to?: string;
    testId?: string;
    children: ReactNode;
}

/** Frame of a list card, shared by every list. */
function CardFrame({accentColor, onClick, asButton = false, to, testId, children}: CardFrameProps) {
    const isWholeCardTarget = asButton || Boolean(to);
    const isClickable = Boolean(onClick || to);

    return (
        <Box
            {...(asButton && {component: ButtonBase})}
            {...(to && {component: Link, to})}
            data-testid={testId}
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
                cursor: isClickable ? 'pointer' : 'default',
                transition: 'transform 200ms ease, box-shadow 200ms ease, border-color 200ms ease',
                WebkitTapHighlightColor: 'transparent',
                // Undoes the look of a button or link and fills the grid cell, so cards in a row end level.
                ...(isWholeCardTarget && {
                    width: '100%', height: '100%', alignItems: 'stretch', justifyContent: 'flex-start', textAlign: 'left',
                    color: 'inherit', textDecoration: 'none',
                }),
                '&::before': {
                    content: '""',
                    position: 'absolute',
                    inset: '0 auto 0 0',
                    width: 4,
                    bgcolor: accentColor,
                    boxShadow: `0 0 8px ${alpha(accentColor, 0.3)}`,
                },
                ...(isClickable && {
                    '&:hover, &:focus-visible': {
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
