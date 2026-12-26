import {useState} from 'react';
import {MenuItem, Select, Stack} from '@mui/material';

import LanguageFlag from '@modules/dashboard/components/LanguageFlag';
import {LANGUAGE_OPTIONS, readLanguagePreference, saveLanguagePreference} from '@modules/dashboard/utils/languagePreference';
import {scrollableMenuPaper} from '@utils/mui/thinScrollbar';

/**
 * Language choice of one user, remembered on this device. A small button with the flag and code of the language; its list opens upwards.
 */
function LanguageSelect({userId}: {userId?: string}) {
    const [language, setLanguage] = useState(() => readLanguagePreference(userId));
    const selected = LANGUAGE_OPTIONS.find(({value}) => value === language)?.label;

    return (
        <Select
            size='small'
            value={language}
            onChange={({target}) => {
                setLanguage(target.value);
                saveLanguagePreference(userId, target.value);
            }}
            renderValue={(value) => (
                <Stack direction='row' spacing={1} sx={{alignItems: 'center'}}>
                    <LanguageFlag language={value} />
                    <span>{value.toUpperCase()}</span>
                </Stack>
            )}
            IconComponent={() => null}
            SelectDisplayProps={{'aria-label': `Language: ${selected}`}}
            MenuProps={{
                anchorOrigin: {vertical: 'top', horizontal: 'left'},
                transformOrigin: {vertical: 'bottom', horizontal: 'left'},
                slotProps: {
                    paper: {
                        sx: {
                            ...scrollableMenuPaper, mt: -0.75, border: 1, borderColor: 'borderPrimary',
                            bgcolor: 'backgroundSurface', backgroundImage: 'none',
                        },
                    },
                },
            }}
            sx={{
                height: 44, borderRadius: '12px', bgcolor: 'glassBackground', color: 'text.secondary',
                fontSize: '0.8rem', fontWeight: 600, letterSpacing: '0.04em',
                '&:hover, &.Mui-focused': {color: 'text.primary'},
                // Outweighs the space MUI keeps free for the arrow.
                '& .MuiSelect-select.MuiSelect-select.MuiSelect-select': {px: 1.5},
                '&:not(.Mui-focused) .MuiOutlinedInput-notchedOutline': {borderColor: 'transparent'},
            }}
        >
            {LANGUAGE_OPTIONS.map(({value, label}) => (
                <MenuItem key={value} value={value} sx={{minHeight: {xs: 44, sm: 38}, fontSize: '0.85rem'}}>
                    <Stack direction='row' spacing={1.75} sx={{alignItems: 'center'}}>
                        <LanguageFlag language={value} />
                        <span>{label}</span>
                    </Stack>
                </MenuItem>
            ))}
            <MenuItem disabled value='' sx={{minHeight: 0, fontSize: '0.7rem'}}>
                Translations coming later
            </MenuItem>
        </Select>
    );
}

export default LanguageSelect;
