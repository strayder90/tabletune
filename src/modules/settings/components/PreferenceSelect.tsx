import {Box, MenuItem} from '@mui/material';
import KeyboardArrowDownRounded from '@mui/icons-material/KeyboardArrowDownRounded';

import FormField from '@modules/app/components/FormField';
import type {FormFieldProps} from '@modules/app/components/FormField';
import {LIST_GAP, useListBelow} from '@modules/settings/hooks/useListBelow';
import type {PreferenceOption} from '@modules/settings/types';
import {scrollableMenuPaper} from '@utils/mui/thinScrollbar';

type PreferenceSelectProps = Omit<FormFieldProps, 'select' | 'slotProps' | 'children'> & {
    options: readonly PreferenceOption<string>[];
};

/** Select whose list opens below the field and stays in view. */
function PreferenceSelect({options, ...props}: PreferenceSelectProps): React.JSX.Element {
    const {fieldRef, listHeight, open, onOpen, onClose} = useListBelow();

    return (
        <Box ref={fieldRef} sx={{scrollMarginTop: LIST_GAP}}>
            <FormField
                {...props}
                select
                slotProps={{
                    select: {
                        IconComponent: KeyboardArrowDownRounded,
                        open,
                        onOpen,
                        onClose,
                        MenuProps: {
                            anchorOrigin: {vertical: 'bottom', horizontal: 'left'},
                            transformOrigin: {vertical: 'top', horizontal: 'left'},
                            slotProps: {paper: {sx: {...scrollableMenuPaper, maxHeight: listHeight, mt: `${LIST_GAP}px`}}},
                        },
                    },
                }}
            >
                {options.map((option) => (
                    <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>
                ))}
            </FormField>
        </Box>
    );
}

export default PreferenceSelect;
