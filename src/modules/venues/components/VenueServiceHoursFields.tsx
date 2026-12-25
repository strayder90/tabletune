import AddIcon from '@mui/icons-material/Add';
import RemoveIcon from '@mui/icons-material/Remove';
import {Box, FormControlLabel, IconButton, Stack, Switch, Typography} from '@mui/material';

import FormTimePicker from '@modules/app/components/FormTimePicker';
import {defaultServiceHours} from '@/utils/venue-time';
import type {ServiceWeekday, VenueServiceHours} from '@/types/firestore';

const DAYS: ServiceWeekday[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const LOCAL_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

interface Props {
    value?: VenueServiceHours;
    onChange: (_hours: VenueServiceHours) => void;
    disabled: boolean;
}

export default function VenueServiceHoursFields({value, onChange, disabled}: Props) {
    const hours = value ?? defaultServiceHours();

    return (
        <Stack spacing={1} sx={{mt: 1}}>
            <FormControlLabel
                label='Venue temporarily closed'
                sx={{m: 0}}
                control={<Switch checked={!!hours.closed} disabled={disabled}
                    onChange={(_, closed) => onChange({...hours, closed})} />}
            />
            <Typography variant='body2' color='text.secondary'>
                Closing at or before opening continues into the next day.
            </Typography>
            {DAYS.map((day) => {
                const periods = hours[day];
                const isOpen = periods.length > 0;
                const name = day[0]!.toUpperCase() + day.slice(1);

                return (
                    <Box key={day} sx={{borderTop: 1, borderColor: 'divider', pt: 1}}>
                        <Stack direction='row' sx={{alignItems: 'center', justifyContent: 'space-between'}}>
                            <Typography variant='subtitle2'>{name}</Typography>
                            <Stack direction='row' sx={{alignItems: 'center'}}>
                                {isOpen && (
                                    <IconButton type='button' size='small' disabled={disabled}
                                        aria-label={`Add ${name} period`}
                                        onClick={() => onChange({...hours, [day]: [...periods, {opens: '', closes: ''}]})}>
                                        <AddIcon fontSize='small' />
                                    </IconButton>
                                )}
                                <FormControlLabel
                                    label={isOpen ? 'Open' : 'Closed'}
                                    labelPlacement='start'
                                    sx={{m: 0, gap: 0.5}}
                                    control={<Switch size='small' checked={isOpen} disabled={disabled}
                                        slotProps={{input: {'aria-label': `${name} open`}}}
                                        onChange={(_, open) => onChange({
                                            ...hours, [day]: open ? [{opens: '08:00', closes: '23:00'}] : [],
                                        })} />}
                                />
                            </Stack>
                        </Stack>
                        {periods.map((period, index) => (
                            <Box key={index}>
                                <Box role='group'
                                    aria-label={`${name} period ${index + 1}`}
                                    sx={{display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr) auto',
                                        alignItems: 'center', gap: 0.75, mt: 0.75,
                                        '@media (max-width: 360px)': {
                                            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                                            '& > .MuiIconButton-root': {gridColumn: 2, justifySelf: 'end'},
                                        }}}>
                                    {(['opens', 'closes'] as const).map((field) => (
                                        <Box key={field} sx={{minWidth: 0}}>
                                            <FormTimePicker
                                                label={field === 'opens' ? 'Opens' : 'Closes'}
                                                value={period[field]}
                                                onChange={(time) => onChange({...hours, [day]: periods.map(
                                                    (item, i) => i === index ? {...item, [field]: time} : item
                                                )})}
                                                options={{disabled, error: !LOCAL_TIME.test(period[field]), clipText: true,
                                                    mobileFontSize: '0.7rem', disablePickerButton: disabled}}
                                            />
                                        </Box>
                                    ))}
                                    <IconButton type='button' size='small' disabled={disabled}
                                        aria-label={`Remove ${name} period ${index + 1}`}
                                        onClick={() => onChange({...hours, [day]: periods.filter((_, i) => i !== index)})}>
                                        <RemoveIcon fontSize='small' />
                                    </IconButton>
                                </Box>
                                {(!LOCAL_TIME.test(period.opens) || !LOCAL_TIME.test(period.closes)) && (
                                    <Typography variant='caption' color='error' role='alert'>
                                        Enter valid opening and closing times.
                                    </Typography>
                                )}
                            </Box>
                        ))}
                    </Box>
                );
            })}
        </Stack>
    );
}
