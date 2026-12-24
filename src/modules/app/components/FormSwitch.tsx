import {Switch} from '@mui/material';
import type {SvgIconComponent} from '@mui/icons-material';

import FormSection from '@modules/app/components/FormSection';

interface FormSwitchProps {
    title: string;
    description: string;
    Icon: SvgIconComponent;
    checked: boolean;
    disabled?: boolean;
    /** Name for screen readers when the title alone is not clear. */
    ariaLabel?: string;
    onChange: (_checked: boolean) => void;
}

/** Panel with an on/off switch at its right end. */
function FormSwitch({title, description, Icon, checked, disabled, ariaLabel = title, onChange}: FormSwitchProps) {
    return (
        <FormSection
            title={title}
            description={description}
            Icon={Icon}
            action={(
                <Switch
                    checked={checked}
                    onChange={(_event, value) => onChange(value)}
                    disabled={disabled}
                    slotProps={{input: {'aria-label': ariaLabel}}}
                />
            )}
        />
    );
}

export default FormSwitch;
