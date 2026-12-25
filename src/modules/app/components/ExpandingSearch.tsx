import {useEffect, useRef, useState} from 'react';
import {Box, ClickAwayListener, IconButton, Stack, Tooltip} from '@mui/material';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';

import SearchInput from '@modules/app/components/SearchInput';
import {roundIconButtonSx} from '@utils/mui/roundIconButtonSx';

interface ExpandingSearchProps {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    /** Names the button while the field is hidden. */
    label: string;
}

/** Search icon that slides its field open, for places without room for a permanent one. Closing it, also by a click elsewhere, clears the search. */
function ExpandingSearch({value, onChange, placeholder, label}: ExpandingSearchProps) {
    const [open, setOpen] = useState(false);
    const input = useRef<HTMLInputElement>(null);
    const button = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        if (open) input.current?.focus();
    }, [open]);

    function retract() {
        setOpen(false);
        onChange('');
    }

    function close() {
        retract();
        button.current?.focus();
    }

    return (
        // Without touch events: those come before the click, and the list growing back would move another row under the finger.
        <ClickAwayListener touchEvent={false} onClickAway={() => { if (open) retract(); }}>
            <Stack direction='row' sx={{alignItems: 'center', flexShrink: 0}}>
                <Box
                    inert={!open}
                    onKeyDown={(event) => {
                        if (event.key !== 'Escape') return;
                        // Escape closes the search first, not the dialog around it.
                        event.stopPropagation();
                        close();
                    }}
                    sx={({transitions}) => ({
                        width: open ? 'min(46vw, 260px)' : 0,
                        mr: open ? 1 : 0,
                        opacity: open ? 1 : 0,
                        visibility: open ? 'visible' : 'hidden',
                        overflow: 'hidden',
                        transition: `${transitions.create(['width', 'margin', 'opacity'], {duration: 300, easing: transitions.easing.easeInOut})}, visibility 0s ${open ? 0 : 300}ms`,
                        '@media (prefers-reduced-motion: reduce)': {transition: 'none'},
                    })}
                >
                    <SearchInput fullWidth inputRef={input} value={value} onChange={onChange} placeholder={placeholder} />
                </Box>
                <Tooltip title={open ? 'Close search' : label}>
                    <IconButton
                        ref={button}
                        aria-label={open ? 'Close search' : label}
                        aria-expanded={open}
                        onClick={() => (open ? close() : setOpen(true))}
                        sx={roundIconButtonSx}
                    >
                        {open ? <ChevronRightRounded sx={{fontSize: 24}} /> : <SearchRounded sx={{fontSize: 20}} />}
                    </IconButton>
                </Tooltip>
            </Stack>
        </ClickAwayListener>
    );
}

export default ExpandingSearch;
