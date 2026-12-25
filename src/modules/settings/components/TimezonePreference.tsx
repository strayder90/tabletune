import {useMemo} from 'react';
import {Autocomplete, Box} from '@mui/material';
import KeyboardArrowDownRounded from '@mui/icons-material/KeyboardArrowDownRounded';
import LanguageOutlined from '@mui/icons-material/LanguageOutlined';

import FormField from '@modules/app/components/FormField';
import {LIST_GAP, useListBelow} from '@modules/settings/hooks/useListBelow';
import type {TimezonePreferenceProps} from '@modules/settings/types';
import {thinScrollbar} from '@utils/mui/thinScrollbar';
import {filterVenueTimeZones, getVenueTimeZoneOptions} from '@/utils/venue-timezones';

/**
 * Selects the text once the press that opens the list has ended, so typing replaces it. MUI does this only on the first
 * visit; after that a search would be typed into the middle of the old text.
 */
function selectTextAfterPress({type, currentTarget}: React.SyntheticEvent): void {
    if (type === 'mousedown' && currentTarget instanceof HTMLInputElement) {
        window.addEventListener('mouseup', () => setTimeout(() => currentTarget.select()), {once: true});
    }
}

/** Searchable timezone list with the same zones and search as the venue form. */
function TimezonePreference({value, onChange, disabled, errorMessage}: TimezonePreferenceProps): React.JSX.Element {
    const {fieldRef, listHeight, open, onOpen, onClose} = useListBelow();
    const options = useMemo(() => getVenueTimeZoneOptions(value), [value]);

    return (
        <Box ref={fieldRef} sx={{scrollMarginTop: LIST_GAP}}>
            <Autocomplete
                options={options}
                filterOptions={(zones, {inputValue}) => filterVenueTimeZones(zones, inputValue)}
                value={value}
                disableClearable
                disabled={disabled}
                // Puts the on-screen keyboard away once a zone is picked.
                blurOnSelect='touch'
                popupIcon={<KeyboardArrowDownRounded />}
                onChange={(_, zone) => onChange(zone)}
                open={open}
                onOpen={(event) => {
                    selectTextAfterPress(event);
                    onOpen(event);
                }}
                onClose={onClose}
                slotProps={{
                    popper: {placement: 'bottom-start', modifiers: [{name: 'flip', enabled: false}]},
                    paper: {sx: {mt: `${LIST_GAP}px`, borderRadius: '12px'}},
                    listbox: {sx: {maxHeight: listHeight, ...thinScrollbar}},
                }}
                renderInput={(params) => (
                    <FormField
                        {...params}
                        label='Timezone'
                        Icon={LanguageOutlined}
                        iconColor='primary.main'
                        placeholder='Search city or timezone'
                        error={Boolean(errorMessage)}
                        helperText={errorMessage}
                    />
                )}
            />
        </Box>
    );
}

export default TimezonePreference;
