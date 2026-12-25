import {useId, useRef, useState} from 'react';
import {Box, Button, List, ListItemButton, ListItemText, Popover, Stack, TextField, Typography} from '@mui/material';
import KeyboardArrowDown from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowUp from '@mui/icons-material/KeyboardArrowUp';
import ChecklistRounded from '@mui/icons-material/ChecklistRounded';

const PAGE_SIZE = 3;

export interface ScheduleAssignmentOption {
    id: string;
    guestName: string;
    time: string;
    guestsCount: number;
}

interface ScheduleAssignmentPickerProps {
    bookings: ScheduleAssignmentOption[];
    matchedIds: ReadonlySet<string>;
    disabled?: boolean;
    onSelect: (id: string) => void;
}

function ScheduleAssignmentPicker({bookings, matchedIds, disabled = false, onSelect}: ScheduleAssignmentPickerProps) {
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);
    const [query, setQuery] = useState('');
    const [page, setPage] = useState(0);
    const listRef = useRef<HTMLUListElement>(null);
    const id = useId();
    const results = bookings.filter((booking) => booking.guestName.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
    const lastPage = Math.max(0, Math.ceil(results.length / PAGE_SIZE) - 1);
    const currentPage = Math.min(page, lastPage);
    const visible = results.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);

    function close() {
        setAnchor(null);
        setQuery('');
        setPage(0);
    }

    function changePage(next: number) {
        setPage(next);
        listRef.current?.focus();
    }

    return (
        <>
            <Button variant='outlined' startIcon={<ChecklistRounded />} disabled={disabled} aria-haspopup='dialog' aria-expanded={Boolean(anchor)}
                aria-controls={anchor ? id : undefined} onClick={(event) => setAnchor(event.currentTarget)} sx={{
                    minHeight: {xs: 44, sm: 40}, px: 2, borderRadius: '999px', borderColor: 'glassBorder', bgcolor: 'glassBackground', textTransform: 'none',
                    color: 'beige.main',
                }}>
                Assign reservations
            </Button>
            <Popover open={Boolean(anchor)} anchorEl={anchor} onClose={close} anchorOrigin={{vertical: 'bottom', horizontal: 'center'}}
                transformOrigin={{vertical: 'top', horizontal: 'center'}}
                slotProps={{paper: {id, role: 'dialog', 'aria-label': 'Assign reservations'}}}>
                <Box sx={{p: 1.5, width: {xs: 'min(320px, 85vw)', sm: 340}}}>
                    <TextField autoFocus size='small' fullWidth label='Search reservations' value={query}
                        onChange={(event) => { setQuery(event.target.value); setPage(0); }} />
                    <List ref={listRef} dense tabIndex={-1} aria-label='Reservation options' sx={{maxHeight: 280, overflow: 'auto'}}>
                        {visible.map((booking) => <ListItemButton key={booking.id}
                            sx={{border: '2px solid', borderColor: matchedIds.has(booking.id) ? 'error.main' : 'transparent', borderRadius: 1}}
                            onClick={() => { close(); onSelect(booking.id); }}>
                            <ListItemText primary={`${booking.guestName} - ${booking.time} - ${booking.guestsCount} guests`} />
                        </ListItemButton>)}
                        {!results.length && <Typography component='li' variant='body2' color='text.secondary' sx={{p: 1}}>No reservations found.</Typography>}
                    </List>
                    {results.length > PAGE_SIZE && <Stack direction='row' sx={{alignItems: 'center', justifyContent: 'space-between', gap: 0.5}}>
                        {currentPage > 0 && <Button size='small' startIcon={<KeyboardArrowUp />} onClick={() => changePage(currentPage - 1)}
                            sx={{textTransform: 'none'}}>Previous</Button>}
                        <Typography variant='caption' color='text.secondary' role='status'>
                            {currentPage * PAGE_SIZE + 1}–{Math.min((currentPage + 1) * PAGE_SIZE, results.length)} of {results.length}
                        </Typography>
                        {currentPage < lastPage && <Button size='small' endIcon={<KeyboardArrowDown />} onClick={() => changePage(currentPage + 1)}
                            sx={{textTransform: 'none'}}>Load more</Button>}
                    </Stack>}
                </Box>
            </Popover>
        </>
    );
}

export default ScheduleAssignmentPicker;
