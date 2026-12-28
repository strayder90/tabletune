import {Box, Typography} from '@mui/material';
import {alpha} from '@mui/material/styles';
import CategoryOutlined from '@mui/icons-material/CategoryOutlined';
import type {UseFormRegisterReturn} from 'react-hook-form';

import FormFieldLabel from '@modules/app/components/FormFieldLabel';
import {SUPPORT_TOPICS} from '@modules/settings/constants/support';
import type {SupportTopic} from '@/types/firestore';

const TOPICS = Object.keys(SUPPORT_TOPICS) as SupportTopic[];
const LABEL_ID = 'support-topic';

interface SupportTopicPickerProps {
    value: SupportTopic;
    disabled: boolean;
    field: UseFormRegisterReturn;
}

/** Real radio buttons under large tiles, so the arrow keys and screen readers work as usual. */
function SupportTopicPicker({value, disabled, field}: SupportTopicPickerProps) {
    return (
        <Box role='radiogroup' aria-labelledby={LABEL_ID}>
            <FormFieldLabel id={LABEL_ID} Icon={CategoryOutlined} required>What is it about?</FormFieldLabel>
            <Box sx={{display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1}}>
                {TOPICS.map((topic) => {
                    const {label, Icon, color} = SUPPORT_TOPICS[topic];
                    const isSelected = topic === value;

                    return (
                        <Box
                            key={topic}
                            component='label'
                            sx={({palette}) => ({
                                position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 0.5,
                                minHeight: 72, borderRadius: '14px', border: 1, cursor: disabled ? 'default' : 'pointer', transition: 'background-color 200ms, border-color 200ms',
                                borderColor: isSelected ? palette[color].main : palette.borderPrimary,
                                bgcolor: isSelected ? alpha(palette[color].main, 0.12) : palette.glassBackground,
                                '&:has(:focus-visible)': {outline: '2px solid', outlineColor: palette.primary.light, outlineOffset: 2},
                            })}
                        >
                            <Box
                                component='input'
                                type='radio'
                                value={topic}
                                {...field}
                                disabled={disabled}
                                sx={{position: 'absolute', inset: 0, width: '100%', height: '100%', m: 0, opacity: 0, cursor: 'inherit'}}
                            />
                            <Icon sx={{fontSize: 24, color: `${color}.main`}} />
                            <Typography variant='body2' sx={{fontWeight: 600, color: isSelected ? 'text.primary' : 'text.secondary'}}>{label}</Typography>
                        </Box>
                    );
                })}
            </Box>
        </Box>
    );
}

export default SupportTopicPicker;
