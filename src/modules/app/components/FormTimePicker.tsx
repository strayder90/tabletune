import {useState} from 'react';
import dayjs from 'dayjs';
import type {SvgIconComponent} from '@mui/icons-material';

import {TimePicker} from '@modules/app/components/Pickers';
import {formPickerSlotProps} from '@modules/app/components/formPickerSlotProps';
import {compactPickerSlotProps} from '@utils/mui/compactPickerSlotProps';

interface FormTimePickerProps {
    label: string;
    /** Puts the label above the field, as in `FormField`. Without it the label floats inside, for tight rows. */
    Icon?: SvgIconComponent;
    value: string;
    onChange: (value: string) => void;
    options: Parameters<typeof compactPickerSlotProps>[0];
    closeOnAccept?: boolean;
    /** Times (`HH:mm`) that cannot be picked. They can still be typed, so the form has to check them too. */
    isUnavailable?: (time: string) => boolean;
}

const MINUTES = Array.from({length: 60}, (_, minute) => String(minute).padStart(2, '0'));

function FormTimePicker({label, Icon, value, onChange, options, closeOnAccept = false, isUnavailable}: FormTimePickerProps) {
    const [open, setOpen] = useState(false);
    const slotProps = Icon ? formPickerSlotProps(Icon, options) : compactPickerSlotProps(options);

    return (
        <TimePicker
            label={label}
            value={value ? dayjs(value, 'HH:mm') : null}
            onChange={(time) => onChange(time?.isValid() ? time.format('HH:mm') : '')}
            ampm={false}
            shouldDisableTime={isUnavailable && ((time, view) => view === 'hours'
                ? MINUTES.every((minute) => isUnavailable(`${time.format('HH')}:${minute}`)) : isUnavailable(time.format('HH:mm')))}
            closeOnSelect
            {...(closeOnAccept && {
                open, onOpen: () => setOpen(true), onClose: () => setOpen(false), onAccept: () => setOpen(false),
            })}
            slotProps={{...slotProps, ...(closeOnAccept && {popper: {
                // Desktop hours and minutes are separate lists. Close after either
                // selection, once the option has handled its click. Mobile uses a dialog.
                onClick: (event: React.MouseEvent<HTMLElement>) => {
                    if (event.target instanceof Element && event.target.closest('[role="option"]:not([aria-disabled="true"])')) setOpen(false);
                },
            }})}}
        />
    );
}

export default FormTimePicker;
