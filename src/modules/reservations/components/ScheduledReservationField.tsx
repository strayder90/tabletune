import {Autocomplete, Box, useMediaQuery, useTheme} from '@mui/material';
import EventAvailableOutlined from '@mui/icons-material/EventAvailableOutlined';
import PersonSearchOutlined from '@mui/icons-material/PersonSearchOutlined';

import FormField from '@modules/app/components/FormField';
import FormSwitch from '@modules/app/components/FormSwitch';
import ScheduledGuestRow from '@modules/reservations/components/ScheduledGuestRow';
import ScheduledGuestSheet from '@modules/reservations/components/ScheduledGuestSheet';
import type {ScheduledReservationOption} from '@modules/reservations/utils/scheduledReservationOption';

interface ScheduledReservationFieldProps {
    checked: boolean;
    value: ScheduledReservationOption | null;
    options: ScheduledReservationOption[];
    loading?: boolean;
    failed?: boolean;
    disabled?: boolean;
    onCheckedChange: (checked: boolean) => void;
    onSelect: (id: string | null) => void;
}

const PLACEHOLDER = 'Search scheduled reservations';

/** Switch and guest search for giving a table to somebody who is already booked. */
function ScheduledReservationField({
    checked, value, options, loading, failed = false, disabled = false, onCheckedChange, onSelect,
}: ScheduledReservationFieldProps) {
    const isPhone = useMediaQuery(useTheme().breakpoints.down('sm'));
    // Choosing somebody fills in their name, so nobody can be chosen before the names are here.
    const known = loading ? [] : options;
    // The chosen booking stays in the list, also when a refresh no longer returns it.
    const shownOptions = value && !known.some((option) => option.id === value.id) ? [...known, value] : known;
    const groups = [...new Set(shownOptions.map((option) => option.group))];
    const isMixed = groups.length > 1;
    const error = failed ? 'Unable to load scheduled reservations.' : undefined;

    return (
        <FormSwitch title='Add scheduled reservation' description='Seat a guest who is already booked for this day.' Icon={EventAvailableOutlined}
            checked={checked} disabled={disabled} onChange={onCheckedChange}>
            {checked && (isPhone ? (
                <ScheduledGuestSheet placeholder={PLACEHOLDER} value={value} options={shownOptions} groups={groups} loading={loading}
                    error={error} disabled={disabled} onSelect={onSelect} />
            ) : (
                <Autocomplete<ScheduledReservationOption>
                    value={value}
                    options={groups.flatMap((group) => shownOptions.filter((option) => option.group === group))}
                    groupBy={isMixed ? (option) => option.group : undefined}
                    isOptionEqualToValue={(option, selected) => option.id === selected.id}
                    getOptionKey={(option) => option.id}
                    slotProps={{paper: {sx: {'& .MuiAutocomplete-groupLabel': {color: 'beige.main'}}}}}
                    loading={loading}
                    disabled={disabled}
                    renderOption={({key, ...props}, option) => (
                        <Box component='li' key={key} {...props} sx={{'&:not(:last-of-type)': {borderBottom: 1, borderColor: 'divider'}}}>
                            <ScheduledGuestRow option={option} />
                        </Box>
                    )}
                    onChange={(_, option) => onSelect(option?.id ?? null)}
                    renderInput={(params) => (
                        <FormField {...params} label='Guest name' Icon={PersonSearchOutlined} required placeholder={PLACEHOLDER}
                            error={failed} helperText={error} />
                    )}
                />
            ))}
        </FormSwitch>
    );
}

export default ScheduledReservationField;
