import {useState} from 'react';
import type {MouseEvent, ReactNode} from 'react';
import {IconButton, Menu} from '@mui/material';
import {MoreVertRounded} from '@mui/icons-material';

interface CardMenuProps {
    label: string;
    /** The `MenuItem`s; picking one closes the menu. */
    children: ReactNode;
}

/** The three dots of a list card. Its clicks never reach the card itself. */
function CardMenu({label, children}: CardMenuProps) {
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);

    const close = (event: MouseEvent) => {
        event.stopPropagation();
        setAnchor(null);
    };

    return (
        <>
            <IconButton
                aria-label={label}
                onClick={(event) => {
                    event.stopPropagation();
                    setAnchor(event.currentTarget);
                }}
                onMouseDown={(event) => event.stopPropagation()}
                sx={{
                    width: 44, height: 44, flexShrink: 0, color: 'text.primary',
                    bgcolor: 'glassBackground', border: 1, borderColor: 'glassBorder',
                    '&:hover': {bgcolor: 'backgroundSurfaceLight'},
                }}
            >
                <MoreVertRounded sx={{fontSize: 22}} />
            </IconButton>

            <Menu
                anchorEl={anchor}
                open={Boolean(anchor)}
                onClose={() => setAnchor(null)}
                onClick={close}
                anchorOrigin={{vertical: 'top', horizontal: 'right'}}
                transformOrigin={{vertical: 'bottom', horizontal: 'right'}}
                sx={{'& .MuiPaper-root': {borderRadius: '12px'}}}
            >
                {children}
            </Menu>
        </>
    );
}

export default CardMenu;
