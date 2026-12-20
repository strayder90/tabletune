import {useId, useState} from 'react';
import {Box, Button, List, ListItemButton, ListItemText, Popover, TextField, Typography} from '@mui/material';
import {ChecklistRounded} from '@mui/icons-material';

export interface ScheduleAssignmentOption {
    id: string;
    guestName: string;
    description: string;
}

interface ScheduleAssignmentPickerProps {
    bookings: ScheduleAssignmentOption[];
    matchedIds: ReadonlySet<string>;
    onSelect: (id: string) => void;
}

function ScheduleAssignmentPicker({bookings, matchedIds, onSelect}: ScheduleAssignmentPickerProps) {
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);
    const [query, setQuery] = useState('');
    const id = useId();
    const results = bookings.filter((booking) => booking.guestName.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));

    function close() {
        setAnchor(null);
        setQuery('');
    }

    return (
        <>
            <Button variant='outlined' startIcon={<ChecklistRounded />} aria-haspopup='dialog' aria-expanded={Boolean(anchor)}
                aria-controls={anchor ? id : undefined} onClick={(event) => setAnchor(event.currentTarget)} sx={{alignSelf: 'flex-start', textTransform: 'none'}}>
                Assign reservations
            </Button>
            <Popover open={Boolean(anchor)} anchorEl={anchor} onClose={close} anchorOrigin={{vertical: 'bottom', horizontal: 'left'}}
                slotProps={{paper: {id, role: 'dialog', 'aria-label': 'Assign reservations'}}}>
                <Box sx={{p: 1.5, width: {xs: 'min(320px, 85vw)', sm: 340}}}>
                    <TextField autoFocus size='small' fullWidth label='Search reservations' value={query}
                        onChange={(event) => setQuery(event.target.value)} />
                    <List dense sx={{maxHeight: 280, overflow: 'auto'}}>
                        {results.map((booking) => <ListItemButton key={booking.id}
                            sx={{border: '2px solid', borderColor: matchedIds.has(booking.id) ? 'error.main' : 'transparent', borderRadius: 1}}
                            onClick={() => { close(); onSelect(booking.id); }}>
                            <ListItemText primary={booking.guestName} secondary={booking.description} />
                        </ListItemButton>)}
                        {!results.length && <Typography component='li' variant='body2' color='text.secondary' sx={{p: 1}}>No reservations found.</Typography>}
                    </List>
                </Box>
            </Popover>
        </>
    );
}

export default ScheduleAssignmentPicker;
