import {Button} from '@mui/material';
import CheckRounded from '@mui/icons-material/CheckRounded';
import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';

import {useCopy} from '@modules/app/hooks/useCopy';

/** Button with words that copies a text. For a small icon beside a value, use `CopyButton`. */
function CopyTextButton({value, label}: {value: string; label: string}) {
    const {result, copy} = useCopy(value);
    const Icon = result === 'copied' ? CheckRounded : result === 'failed' ? ErrorOutlineRounded : ContentCopyRounded;

    return (
        <Button type='button' variant='outlined' startIcon={<Icon />} onClick={copy} aria-live='polite' sx={{minHeight: 44}}>
            {result === 'copied' ? 'Copied' : result === 'failed' ? 'Could not copy' : label}
        </Button>
    );
}

export default CopyTextButton;
