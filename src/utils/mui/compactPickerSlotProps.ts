interface CompactPickerOptions {
    disabled: boolean;
    error: boolean;
    helperText?: string;
    required?: boolean;
    mobileFontSize?: '0.7rem' | '0.75rem';
    clipText?: boolean;
    shrinkLabel?: boolean;
    disablePickerButton?: boolean;
}

export function compactPickerSlotProps({
    disabled,
    error,
    helperText,
    required = true,
    mobileFontSize = '0.75rem',
    clipText = false,
    shrinkLabel = false,
    disablePickerButton,
}: CompactPickerOptions) {
    return {
        textField: {
            disabled,
            size: 'small' as const,
            fullWidth: true,
            required,
            error,
            helperText,
            sx: {
                '& .MuiOutlinedInput-root': {
                    fontSize: {xs: mobileFontSize, sm: '0.875rem'},
                    cursor: 'pointer',
                },
                '& .MuiOutlinedInput-input': {
                    ...(clipText ? {textOverflow: 'clip'} : {}),
                    WebkitTextFillColor: 'inherit',
                    paddingRight: {xs: '4px', sm: '8px'},
                },
                '& .MuiInputAdornment-root': {marginLeft: {xs: '2px', sm: '8px'}},
            },
            ...(shrinkLabel ? {slotProps: {inputLabel: {shrink: true}}} : {}),
        },
        openPickerButton: {
            size: 'small' as const,
            ...(disablePickerButton === undefined ? {} : {disabled: disablePickerButton}),
            sx: {
                mr: {xs: -1, sm: -0.5},
                cursor: 'pointer',
                '& .MuiSvgIcon-root': {fontSize: {xs: '1rem', sm: '1.25rem'}},
            },
        },
    };
}
