import {Button, FormControlLabel, Stack, Switch, TextField, Typography} from '@mui/material';

import type {ServiceWeekday, VenueServiceHours} from '@/types/firestore';

const DAYS: ServiceWeekday[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

export function emptyServiceHours(): VenueServiceHours {
    return {monday: [], tuesday: [], wednesday: [], thursday: [], friday: [], saturday: [], sunday: []};
}

interface Props {
    value?: VenueServiceHours;
    onChange: (_hours: VenueServiceHours) => void;
    disabled: boolean;
}

export default function VenueServiceHoursFields({value, onChange, disabled}: Props) {
    const hours = value ?? emptyServiceHours();

    return (
        <Stack spacing={1}>
            <FormControlLabel
                label='Venue temporarily closed'
                control={<Switch checked={!!hours.closed} disabled={disabled}
                    onChange={(_, closed) => onChange({...hours, closed})} />}
            />
            <Typography variant='body2' color='text.secondary'>Closing at or before opening continues into the next day.</Typography>
            {DAYS.map((day) => (
                <Stack key={day} spacing={0.75}>
                    <Typography variant='subtitle2' sx={{textTransform: 'capitalize'}}>{day}</Typography>
                    {hours[day].map((period, index) => (
                        <Stack key={index} direction='row' spacing={1} sx={{alignItems: 'center'}}>
                            {(['opens', 'closes'] as const).map((field) => (
                                <TextField key={field} size='small' type='time' label={`${day} ${field}`}
                                    slotProps={{inputLabel: {shrink: true}}} value={period[field]} disabled={disabled}
                                    onChange={(event) => onChange({...hours, [day]: hours[day].map(
                                        (item, i) => i === index ? {...item, [field]: event.target.value} : item
                                    )})} />
                            ))}
                            <Button size='small' disabled={disabled} onClick={() => onChange({
                                ...hours, [day]: hours[day].filter((_, i) => i !== index),
                            })}>Remove</Button>
                        </Stack>
                    ))}
                    <Button size='small' disabled={disabled} onClick={() => onChange({
                        ...hours, [day]: [...hours[day], {opens: '', closes: ''}],
                    })}>Add {day} hours</Button>
                </Stack>
            ))}
        </Stack>
    );
}
