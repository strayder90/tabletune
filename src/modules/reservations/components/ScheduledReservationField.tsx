import {Autocomplete} from '@mui/material';
import EventAvailableOutlined from '@mui/icons-material/EventAvailableOutlined';
import PersonSearchOutlined from '@mui/icons-material/PersonSearchOutlined';

import FormField from '@modules/app/components/FormField';
import FormSwitch from '@modules/app/components/FormSwitch';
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

/** Switch and guest search for giving a table to somebody who is already booked. */
function ScheduledReservationField({
    checked, value, options, loading, failed = false, disabled = false, onCheckedChange, onSelect,
}: ScheduledReservationFieldProps) {
    // Choosing somebody fills in their name, so nobody can be chosen before the names are here.
    const known = loading ? [] : options;
    // The chosen booking stays in the list, also when a refresh no longer returns it.
    const shownOptions = value && !known.some((option) => option.id === value.id) ? [...known, value] : known;
    const groups = [...new Set(shownOptions.map((option) => option.group))];
    const isMixed = groups.length > 1;

    return (
        <FormSwitch title='Add scheduled reservation' description='Seat a guest who is already booked for this day.' Icon={EventAvailableOutlined}
            checked={checked} disabled={disabled} onChange={onCheckedChange}>
            {checked && (
                <Autocomplete<ScheduledReservationOption>
                    value={value}
                    options={groups.flatMap((group) => shownOptions.filter((option) => option.group === group))}
                    groupBy={isMixed ? (option) => option.group : undefined}
                    isOptionEqualToValue={(option, selected) => option.id === selected.id}
                    getOptionKey={(option) => option.id}
                    slotProps={{paper: {sx: {'& .MuiAutocomplete-groupLabel': {color: 'beige.main'}}}}}
                    loading={loading}
                    disabled={disabled}
                    onChange={(_, option) => onSelect(option?.id ?? null)}
                    renderInput={(params) => (
                        <FormField {...params} label='Guest name' Icon={PersonSearchOutlined} required placeholder='Search scheduled reservations'
                            error={failed} helperText={failed ? 'Unable to load scheduled reservations.' : undefined} />
                    )}
                />
            )}
        </FormSwitch>
    );
}

export default ScheduledReservationField;
