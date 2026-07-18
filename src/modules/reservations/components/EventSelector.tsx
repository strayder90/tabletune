import {
    Box,
    FormControl,
    MenuItem,
    Select,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import type {SelectChangeEvent} from '@mui/material';

import type {Event} from '@/types/firestore';
import {getEventRelativeLabel} from '@modules/reservations/utils/eventLabels';

interface EventSelectorProps {
    events: Event[];
    selectedEventId: string | null;
    onChange: (eventId: string | null) => void;
    disabled?: boolean;
}

function EventSelector({
    events,
    selectedEventId,
    onChange,
    disabled = false,
}: EventSelectorProps): React.JSX.Element {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

    const handleChange = (e: SelectChangeEvent<string>) => {
        const value = e.target.value;
        onChange(value === '' ? null : value);
    };

    return (
        <FormControl
            size='small'
            sx={{
                minWidth: isMobile ? '100%' : 260,
                mb: {xs: 0, md: 0},
            }}
        >
            <Select
                value={selectedEventId ?? ''}
                onChange={handleChange}
                disabled={disabled || events.length === 0}
                displayEmpty
                renderValue={(value) => {
                    if (!value) {
                        return (
                            <Typography variant='body2' sx={{color: 'text.secondary', fontWeight: 500}}>
                                General Reservations
                            </Typography>
                        );
                    }
                    const event = events.find((e) => e.id === value);

                    if (!event) return '';
                    const label = getEventRelativeLabel(event.startDate);

                    return (
                        <Box sx={{display: 'flex', alignItems: 'center', gap: 1}}>
                            <Typography variant='body2' sx={{color: 'text.primary', fontWeight: 600}}>
                                {event.name}
                            </Typography>
                            <Typography
                                variant='caption'
                                sx={{
                                    color: 'rgba(255,255,255,0.35)',
                                    fontWeight: 400,
                                }}
                            >
                                {label}
                            </Typography>
                        </Box>
                    );
                }}
                sx={{
                    height: {xs: '44px', md: '42px'},
                    backgroundColor: theme.palette.backgroundInput,
                    borderRadius: '14px',
                    '& .MuiOutlinedInput-notchedOutline': {
                        borderColor: theme.palette.borderPrimary,
                        borderRadius: '14px',
                    },
                    '&:hover .MuiOutlinedInput-notchedOutline': {
                        borderColor: theme.palette.borderLight,
                    },
                    '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                        borderColor: theme.palette.borderFocus,
                    },
                    '& .MuiSelect-icon': {
                        color: 'text.secondary',
                    },
                    '& .MuiSelect-select': {
                        color: theme.palette.text.primary,
                        fontSize: '14px',
                    },
                }}
            >
                <MenuItem value='' disabled>
                    <Typography variant='body2' sx={{color: 'text.secondary'}}>
                        Select an event
                    </Typography>
                </MenuItem>
                {events.map((event) => {
                    const label = getEventRelativeLabel(event.startDate);

                    return (
                        <MenuItem key={event.id} value={event.id}>
                            <Box
                                sx={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    width: '100%',
                                    gap: 2,
                                }}
                            >
                                <Typography
                                    variant='body2'
                                    sx={{
                                        fontWeight: 500,
                                        color: 'text.primary',
                                    }}
                                >
                                    {event.name}
                                </Typography>
                                <Typography
                                    variant='caption'
                                    sx={{
                                        color: 'rgba(255,255,255,0.35)',
                                        fontWeight: 400,
                                        whiteSpace: 'nowrap',
                                    }}
                                >
                                    {label}
                                </Typography>
                            </Box>
                        </MenuItem>
                    );
                })}
            </Select>
        </FormControl>
    );
}

export default EventSelector;
