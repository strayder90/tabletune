import type {SvgIconComponent} from '@mui/icons-material';

import FormFieldLabel from '@modules/app/components/FormFieldLabel';
import {compactPickerSlotProps} from '@utils/mui/compactPickerSlotProps';

/** Date and time field styling that matches `FormField`: icon and label above a 44px input. */
export function formPickerSlotProps(Icon: SvgIconComponent, options: Parameters<typeof compactPickerSlotProps>[0]) {
    const {textField, openPickerButton} = compactPickerSlotProps(options);

    return {
        openPickerButton,
        textField: {
            ...textField,
            sx: {...textField.sx, '& .MuiPickersInputBase-root': {minHeight: 44, borderRadius: '12px'}},
            slots: {inputLabel: FormFieldLabel},
            // Without `shrink: false` the border leaves a gap for a label that is no longer there.
            slotProps: {inputLabel: {shrink: false, Icon}},
        },
    };
}
