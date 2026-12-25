import {useRef} from 'react';
import {Box, Button, Typography} from '@mui/material';
import CloudUpload from '@mui/icons-material/CloudUpload';
import ImageOutlined from '@mui/icons-material/ImageOutlined';

import FormFieldLabel from '@modules/app/components/FormFieldLabel';

interface EventCoverFieldProps {
    /** Image as a data URL, or empty. */
    value?: string;
    disabled: boolean;
    onChange: (_value: string) => void;
}

/** Drop zone for the cover image, with a preview once there is one. */
function EventCoverField({value, disabled, onChange}: EventCoverFieldProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);

    const readFile = (file?: File) => {
        if (!file) return;

        const reader = new FileReader();
        reader.onload = () => onChange(reader.result as string);
        reader.readAsDataURL(file);
    };

    return (
        <Box>
            <FormFieldLabel Icon={ImageOutlined}>Cover image</FormFieldLabel>
            <Box
                sx={{
                    border: '2px dashed',
                    borderColor: value ? 'primary.main' : 'borderLight',
                    borderRadius: '12px',
                    p: 1,
                    textAlign: 'center',
                    cursor: 'pointer',
                    bgcolor: value ? 'action.selected' : 'glassBackground',
                    transition: 'border-color 0.2s, background-color 0.2s',
                    '&:hover': {borderColor: 'primary.main'},
                    pointerEvents: disabled ? 'none' : 'auto',
                    minHeight: 48,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 1,
                }}
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                    e.preventDefault();
                    readFile(e.dataTransfer.files?.[0]);
                }}
            >
                {value ? (
                    <Box sx={{width: '100%'}}>
                        <Box
                            component='img'
                            src={value}
                            alt='Event background'
                            sx={{maxHeight: 80, maxWidth: '100%', objectFit: 'contain', borderRadius: 1, display: 'block', mx: 'auto'}}
                        />
                        <Button
                            size='small'
                            variant='outlined'
                            color='error'
                            onClick={(e) => {
                                e.stopPropagation();
                                onChange('');
                            }}
                            sx={{mt: 0.5}}
                        >
                            Remove
                        </Button>
                    </Box>
                ) : (
                    <>
                        <CloudUpload sx={{fontSize: 22, color: 'text.secondary'}} />
                        <Typography variant='caption' color='text.secondary'>Choose an image or drop it here</Typography>
                    </>
                )}
                <input
                    ref={fileInputRef}
                    type='file'
                    accept='image/*'
                    style={{display: 'none'}}
                    onChange={(e) => {
                        readFile(e.target.files?.[0]);
                        // Lets the same file be chosen again.
                        e.target.value = '';
                    }}
                />
            </Box>
        </Box>
    );
}

export default EventCoverField;
