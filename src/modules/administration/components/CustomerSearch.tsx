import {useEffect, useRef, useState} from 'react';
import type {KeyboardEvent} from 'react';
import {Autocomplete, Box, IconButton, InputAdornment, Stack, TextField, Typography, useTheme} from '@mui/material';
import CloseRounded from '@mui/icons-material/CloseRounded';
import PersonSearchOutlined from '@mui/icons-material/PersonSearchOutlined';
import SearchRounded from '@mui/icons-material/SearchRounded';

import CustomerAvatar from '@modules/administration/components/CustomerAvatar';
import type {Customer} from '@modules/administration/types';
import {ACCESS_LABELS, findCustomersByName} from '@modules/administration/utils/customers';
import {roundIconButtonSx} from '@utils/mui/roundIconButtonSx';
import {searchFieldStyles} from '@utils/mui/searchFieldStyles';
import {scrollableMenuPaper} from '@utils/mui/thinScrollbar';

const MOST_SHOWN = 6;

interface CustomerSearchProps {
    customers: readonly Customer[];
    isLoading: boolean;
    /** An icon that opens the field, for a header without room for it. */
    isCompact: boolean;
    onOpen: (customer: Customer) => void;
    /** Goes on in the list of customers, which also finds the names and emails of owners. */
    onSearchOwners: (search: string) => void;
}

/** Either a customer, or the way to look further. */
type Option = Customer | 'owners';

function SearchField({customers, isLoading, autoFocus = false, onOpen, onSearchOwners}: Omit<CustomerSearchProps, 'isCompact'> & {autoFocus?: boolean}) {
    const theme = useTheme();
    const [text, setText] = useState('');
    const isSearching = text.trim() !== '';
    const found = isSearching ? findCustomersByName(customers, text).slice(0, MOST_SHOWN) : [];

    return (
        <Autocomplete<Option, false, false, true>
            freeSolo
            fullWidth
            clearOnEscape
            autoHighlight
            options={isSearching && !isLoading ? [...found, 'owners'] : []}
            filterOptions={(options) => options}
            getOptionLabel={() => text}
            getOptionKey={(option) => typeof option === 'string' ? option : option.organization.id}
            value={null}
            inputValue={text}
            onInputChange={(_event, value, reason) => { if (reason !== 'reset') setText(value); }}
            onChange={(_event, value, reason) => {
                if (!value) return;
                // Enter can be faster than the highlight of the first suggestion, and means the same.
                const chosen = reason === 'createOption' ? found[0] ?? 'owners' : value;

                setText('');

                if (typeof chosen === 'string') onSearchOwners(text.trim());
                else onOpen(chosen);
            }}
            slotProps={{paper: {sx: {...scrollableMenuPaper, mt: 0.5}}, clearIndicator: {'aria-label': 'Clear search'}}}
            renderOption={({key, ...props}, option) => (
                <Box component='li' key={key} {...props} sx={{minHeight: 52, gap: 1.5}}>
                    {option === 'owners' ? (
                        <>
                            <PersonSearchOutlined sx={{width: 38, color: 'primary.main'}} />
                            <Typography variant='body2' sx={{minWidth: 0, overflowWrap: 'anywhere'}}>
                                {found.length === 0 && <Box component='span' sx={{display: 'block', fontWeight: 600}}>No organization has this name</Box>}
                                {`Look for “${text.trim()}” among the owners`}
                            </Typography>
                        </>
                    ) : typeof option !== 'string' && (
                        <>
                            <CustomerAvatar id={option.organization.id} name={option.organization.name} />
                            <Box sx={{flex: 1, minWidth: 0}}>
                                <Typography noWrap sx={{fontSize: '0.9rem', fontWeight: 600}}>{option.organization.name}</Typography>
                                <Typography variant='caption' sx={{color: 'textMuted'}}>{ACCESS_LABELS[option.access]}</Typography>
                            </Box>
                        </>
                    )}
                </Box>
            )}
            renderInput={({slotProps, ...params}) => (
                <TextField
                    {...params}
                    size='small'
                    autoFocus={autoFocus}
                    placeholder='Search customers'
                    sx={searchFieldStyles(theme)}
                    slotProps={{
                        ...slotProps,
                        htmlInput: {...slotProps.htmlInput, 'aria-label': 'Search customers', 'aria-busy': isSearching && isLoading},
                        input: {
                            ...slotProps.input,
                            startAdornment: <InputAdornment position='start' sx={{ml: 0.75}}><SearchRounded sx={{fontSize: 18, color: 'textMuted'}} /></InputAdornment>,
                        },
                    }}
                />
            )}
        />
    );
}

/** Finds a customer from everywhere in Administration. It looks only through what is loaded already. */
function CustomerSearch({isCompact, ...field}: CustomerSearchProps) {
    const [isOpen, setOpen] = useState(false);
    const button = useRef<HTMLButtonElement>(null);
    const returnsFocus = useRef(false);

    useEffect(() => {
        if (!isOpen && returnsFocus.current) button.current?.focus();
        returnsFocus.current = false;
    }, [isOpen]);

    if (!isCompact) return <Box sx={{width: {sm: 230, md: 320}, minWidth: 0}}><SearchField {...field} /></Box>;

    if (!isOpen) {
        return (
            <IconButton ref={button} aria-label='Search customers' onClick={() => setOpen(true)} sx={roundIconButtonSx}>
                <SearchRounded sx={{fontSize: 20}} />
            </IconButton>
        );
    }

    const close = () => {
        returnsFocus.current = true;
        setOpen(false);
    };

    return (
        <Stack
            direction='row'
            spacing={1}
            // Over the whole header, which has no room beside the logo, and over the count at the bell.
            sx={{position: 'absolute', inset: 0, zIndex: 2, alignItems: 'center', bgcolor: 'backgroundApp'}}
            // With text in it, Escape first clears the field.
            onKeyDown={(event: KeyboardEvent) => { if (event.key === 'Escape' && !event.defaultPrevented) close(); }}
        >
            <SearchField
                {...field}
                autoFocus
                onOpen={(customer) => {
                    setOpen(false);
                    field.onOpen(customer);
                }}
                onSearchOwners={(search) => {
                    setOpen(false);
                    field.onSearchOwners(search);
                }}
            />
            <IconButton aria-label='Close search' onClick={close} sx={roundIconButtonSx}><CloseRounded sx={{fontSize: 20}} /></IconButton>
        </Stack>
    );
}

export default CustomerSearch;
