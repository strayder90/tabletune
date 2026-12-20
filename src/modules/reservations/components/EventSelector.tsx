import {
    Box,
    FormControl,
    MenuItem,
    Select,
    TextField,
    Typography,
    useTheme,
} from '@mui/material';
import type {SelectChangeEvent} from '@mui/material';

import {sheetNativeSelectStyles} from '@utils/mui/sheetNativeSelectStyles';
import {getEventRelativeLabel} from '@modules/reservations/utils/eventLabels';
import type {EventSelectorProps} from '@modules/reservations/types';

function EventSelector({
    events,
    selectedEventId,
    onChange,
    disabled = false,
    native = false,
    includeRestaurant = false,
}: EventSelectorProps): React.JSX.Element {
    const theme = useTheme();

    const handleChange = (e: SelectChangeEvent<string>) => {
        const value = e.target.value;
        onChange(value === '' ? null : value);
    };

    if (native) {
        return (
            <TextField
                select
                size='small'
                id='reservations-event-filter'
                label='Event'
                value={selectedEventId ?? ''}
                onChange={(e) => onChange(e.target.value === '' ? null : e.target.value)}
                disabled={disabled || (!includeRestaurant && events.length === 0)}
                slotProps={{
                    select: {native: true, inputProps: {'data-testid': 'reservations-event-filter'}},
                    inputLabel: {shrink: true},
                }}
                sx={sheetNativeSelectStyles(theme)}
            >
                <option value='' disabled={!includeRestaurant}>
                    {includeRestaurant ? 'Restaurant service' : 'Select event'}
                </option>
                {events.map((event) => (
                    <option key={event.id} value={event.id}>
                        {`${event.name} — ${getEventRelativeLabel(event.startDate)}`}
                    </option>
                ))}
            </TextField>
        );
    }

    return (
        <FormControl
            size='small'
            sx={{
                minWidth: {xs: 0, sm: 260},
                width: {xs: '100%', sm: 'auto'},
            }}
        >
            <Select
                value={selectedEventId ?? ''}
                onChange={handleChange}
                disabled={disabled || (!includeRestaurant && events.length === 0)}
                displayEmpty
                renderValue={(value) => {
                    if (!value) {
                        return (
                            <Typography variant='body2' sx={{color: 'text.secondary', fontWeight: 500}}>
                                {includeRestaurant ? 'Restaurant service' : 'Select event'}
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
                <MenuItem value='' disabled={!includeRestaurant}>
                    <Typography variant='body2' sx={{color: 'text.secondary'}}>
                        {includeRestaurant ? 'Restaurant service' : 'Select an event'}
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
