import {useEffect, useState} from 'react';
import {Button, IconButton, Tooltip} from '@mui/material';
import CheckRounded from '@mui/icons-material/CheckRounded';
import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';

const RESULT_MS = 2000;

const RESULTS = {
    copied: {title: 'Copied', Icon: CheckRounded, color: 'success.main'},
    failed: {title: 'Could not copy', Icon: ErrorOutlineRounded, color: 'error.main'},
};

interface CopyButtonProps {
    value: string;
    /** What the button does, such as "Copy email". */
    label: string;
    /** Colour of the icon at rest. */
    color?: string;
    showLabel?: boolean;
}

/** Small icon beside a value that copies it and shows for a moment whether that worked. */
function CopyButton({value, label, color: restColor = 'text.secondary', showLabel = false}: CopyButtonProps) {
    const [result, setResult] = useState<keyof typeof RESULTS | null>(null);

    useEffect(() => {
        if (!result) return undefined;

        const timer = setTimeout(() => setResult(null), RESULT_MS);

        return () => clearTimeout(timer);
    }, [result]);

    async function copy() {
        try {
            await navigator.clipboard.writeText(value);
            setResult('copied');
        } catch {
            // The browser can refuse, and offers no clipboard at all without https.
            setResult('failed');
        }
    }

    const {title, Icon, color} = result ? RESULTS[result] : {title: label, Icon: ContentCopyRounded, color: restColor};

    if (showLabel) return (
        <Button type='button' variant='outlined' startIcon={<Icon />} onClick={() => void copy()}
            aria-live='polite' sx={{minHeight: 44}}>
            {result ? title : label}
        </Button>
    );

    return (
        <Tooltip title={title}>
            <IconButton
                onClick={(event) => {
                    // The row or card around it opens on click.
                    event.stopPropagation();
                    void copy();
                }}
                sx={{
                    width: 32, height: 32, flexShrink: 0, color, '&:hover': {color: result ? color : 'text.primary'},
                    // Keeps the icon small and the touch area 44px.
                    '&::after': {content: '""', position: 'absolute', inset: -6},
                }}
            >
                <Icon sx={{fontSize: 17}} />
            </IconButton>
        </Tooltip>
    );
}

export default CopyButton;
