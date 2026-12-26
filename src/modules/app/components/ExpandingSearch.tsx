import {useEffect, useRef, useState, type ReactNode} from 'react';
import {Box, ClickAwayListener, IconButton, Stack, Tooltip} from '@mui/material';
import SearchRounded from '@mui/icons-material/SearchRounded';

import SearchInput from '@modules/app/components/SearchInput';
import {roundIconButtonSx} from '@utils/mui/roundIconButtonSx';

const SLIDE_MS = 300;

interface ExpandingSearchProps {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    /** Names the button while the field is hidden. */
    label: string;
    /** Stands left of the icon and makes room for the field, which then takes the whole width of the row. */
    slidesOver?: ReactNode;
}

/**
 * Search icon that slides its field open, for places without room for a permanent one. The icon makes way for the field and comes back
 * on a click elsewhere or Escape, which also clears the search.
 */
function ExpandingSearch({value, onChange, placeholder, label, slidesOver}: ExpandingSearchProps) {
    const [open, setOpen] = useState(false);
    const input = useRef<HTMLInputElement>(null);
    const button = useRef<HTMLButtonElement>(null);
    const returnsFocus = useRef(false);

    useEffect(() => {
        if (open) input.current?.focus();
        else if (returnsFocus.current) button.current?.focus();

        returnsFocus.current = false;
    }, [open]);

    function retract() {
        setOpen(false);
        onChange('');
    }

    function handleChange(next: string) {
        onChange(next);

        // The clear button disappears together with the text, and would take the focus and the keyboard of the phone along.
        if (!next) input.current?.focus();
    }

    return (
        // Without touch events: those come before the click, and the list growing back would move another row under the finger.
        <ClickAwayListener touchEvent={false} onClickAway={() => { if (open) retract(); }}>
            <Stack direction='row' sx={{alignItems: 'center', ...(slidesOver ? {flex: 1, minWidth: 0} : {flexShrink: 0})}}>
                {slidesOver && (
                    <Box sx={({transitions}) => ({
                        flex: open ? '0 1 0px' : '1 1 0px',
                        minWidth: 0,
                        overflow: 'hidden',
                        opacity: open ? 0 : 1,
                        transition: transitions.create(['flex-grow', 'opacity'], {duration: SLIDE_MS, easing: transitions.easing.easeInOut}),
                        '@media (prefers-reduced-motion: reduce)': {transition: 'none'},
                    })}>
                        {slidesOver}
                    </Box>
                )}
                <Box
                    inert={!open}
                    onKeyDown={(event) => {
                        if (event.key !== 'Escape') return;
                        // Escape closes the search first, not the dialog around it.
                        event.stopPropagation();
                        // The icon can only take the focus once it is back.
                        returnsFocus.current = true;
                        retract();
                    }}
                    sx={({transitions}) => ({
                        ...(slidesOver ? {flex: open ? '1 1 0px' : '0 1 0px', minWidth: 0} : {width: open ? 'min(46vw, 260px)' : 0}),
                        opacity: open ? 1 : 0,
                        visibility: open ? 'visible' : 'hidden',
                        overflow: 'hidden',
                        transition: `${transitions.create(['width', 'flex-grow', 'opacity'], {duration: SLIDE_MS, easing: transitions.easing.easeInOut})}, visibility 0s ${open ? 0 : SLIDE_MS}ms`,
                        '@media (prefers-reduced-motion: reduce)': {transition: 'none'},
                    })}
                >
                    <SearchInput fullWidth snug inputRef={input} value={value} onChange={handleChange} placeholder={placeholder} />
                </Box>
                <Box
                    inert={open}
                    sx={({transitions}) => ({
                        width: open ? 0 : 44,
                        flexShrink: 0,
                        opacity: open ? 0 : 1,
                        visibility: open ? 'hidden' : 'visible',
                        overflow: 'hidden',
                        transition: `${transitions.create(['width', 'opacity'], {duration: SLIDE_MS, easing: transitions.easing.easeInOut})}, visibility 0s ${open ? SLIDE_MS : 0}ms`,
                        '@media (prefers-reduced-motion: reduce)': {transition: 'none'},
                    })}
                >
                    <Tooltip title={open ? '' : label}>
                        <IconButton ref={button} aria-label={label} aria-expanded={open} onClick={() => setOpen(true)} sx={roundIconButtonSx}>
                            <SearchRounded sx={{fontSize: 20}} />
                        </IconButton>
                    </Tooltip>
                </Box>
            </Stack>
        </ClickAwayListener>
    );
}

export default ExpandingSearch;
