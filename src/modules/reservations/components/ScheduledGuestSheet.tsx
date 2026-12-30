import {useRef, useState} from 'react';
import {Box, Button, createFilterOptions, FormHelperText, List, ListItemButton, ListSubheader, Typography} from '@mui/material';
import PersonSearchOutlined from '@mui/icons-material/PersonSearchOutlined';

import FilterSheet from '@modules/app/components/FilterSheet';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import SearchInput from '@modules/app/components/SearchInput';
import ScheduledGuestRow from '@modules/reservations/components/ScheduledGuestRow';
import type {ScheduledReservationOption} from '@modules/reservations/utils/scheduledReservationOption';

interface ScheduledGuestSheetProps {
    placeholder: string;
    value: ScheduledReservationOption | null;
    options: ScheduledReservationOption[];
    /** In the order they are shown. A single kind needs no heading. */
    groups: string[];
    loading?: boolean;
    error?: string;
    disabled?: boolean;
    onSelect: (id: string) => void;
}

const TITLE = 'Choose guest';

/** The same search as on wider screens, where an `Autocomplete` does it. */
const findGuests = createFilterOptions<ScheduledReservationOption>({trim: true});

/**
 * Button and guest list for phones, where the keyboard would cover the list of a search field. The sheet opens without the keyboard and
 * keeps its height, so the search stays at the top with its results right below it.
 */
function ScheduledGuestSheet({placeholder, value, options, groups, loading = false, error, disabled, onSelect}: ScheduledGuestSheetProps) {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState('');
    const searchRef = useRef<HTMLInputElement>(null);
    const found = findGuests(options, {inputValue: search, getOptionLabel: (option) => option.label});

    function openSheet() {
        setSearch('');
        setOpen(true);
    }

    function select(id: string) {
        setOpen(false);
        onSelect(id);
    }

    return (
        <>
            <Box>
                <Button fullWidth variant='outlined' aria-haspopup='dialog' aria-expanded={open} disabled={disabled} onClick={openSheet}
                    startIcon={!value && <PersonSearchOutlined />}
                    sx={{
                        minHeight: 48, borderRadius: '12px', textTransform: 'none', fontWeight: 700,
                        ...(value && {justifyContent: 'space-between', gap: 1.5, textAlign: 'left', bgcolor: 'backgroundInput'}),
                    }}>
                    {value ? (
                        <>
                            <ScheduledGuestRow option={value} />
                            <Box component='span' sx={{flexShrink: 0}}>Change</Box>
                        </>
                    ) : TITLE}
                </Button>
                {error && <FormHelperText error>{error}</FormHelperText>}
            </Box>
            <FilterSheet tall title={TITLE} testId='scheduled-guests-sheet' closeLabel='Close guest list' open={open} onClose={() => setOpen(false)}>
                <Box>
                    <SearchInput fullWidth value={search} onChange={setSearch} placeholder={placeholder} inputRef={searchRef} />
                    {/* Always there, so that a screen reader hears it. */}
                    <Typography role='status' variant='body2' sx={{color: 'text.secondary', '&:not(:empty)': {pt: 1.5}}}>
                        {!loading && !found.length && 'No guest found'}
                    </Typography>
                </Box>
                {loading && <LoadingSpinner inline />}
                {/* Scrolling puts the keyboard away, which covers the end of the list. */}
                <List role='listbox' aria-label={TITLE} disablePadding onTouchMove={() => searchRef.current?.blur()}
                    sx={{flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain'}}>
                    {groups.map((group) => {
                        const guests = found.filter((option) => option.group === group);

                        return guests.length > 0 && (
                            <Box key={group} role='group' aria-label={group}>
                                {groups.length > 1 && (
                                    <ListSubheader component='div' role='presentation' sx={{px: 1.5, lineHeight: '36px', color: 'beige.main', bgcolor: 'backgroundSurface'}}>{group}</ListSubheader>
                                )}
                                {guests.map((option) => (
                                    <ListItemButton key={option.id} role='option' aria-selected={option.id === value?.id} selected={option.id === value?.id}
                                        divider
                                        onClick={() => select(option.id)} sx={{px: 1.5, minHeight: 56, '&:last-of-type': {borderBottom: 0}}}>
                                        <ScheduledGuestRow option={option} />
                                    </ListItemButton>
                                ))}
                            </Box>
                        );
                    })}
                </List>
            </FilterSheet>
        </>
    );
}

export default ScheduledGuestSheet;
