import {useState} from 'react';
import dayjs from 'dayjs';
import {TimePicker} from '@mui/x-date-pickers/TimePicker';

import {compactPickerSlotProps} from '@utils/mui/compactPickerSlotProps';

interface FormTimePickerProps {
    label: string;
    value: string;
    onChange: (value: string) => void;
    options: Parameters<typeof compactPickerSlotProps>[0];
    closeOnAccept?: boolean;
}

function FormTimePicker({label, value, onChange, options, closeOnAccept = false}: FormTimePickerProps) {
    const [open, setOpen] = useState(false);
    const slotProps = compactPickerSlotProps(options);

    return (
        <TimePicker
            label={label}
            value={value ? dayjs(value, 'HH:mm') : null}
            onChange={(time) => onChange(time?.isValid() ? time.format('HH:mm') : '')}
            ampm={false}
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
