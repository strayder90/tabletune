import {IconButton, Tooltip} from '@mui/material';
import CheckRounded from '@mui/icons-material/CheckRounded';
import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';

import {useCopy} from '@modules/app/hooks/useCopy';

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
}

/** Small icon beside a value that copies it and shows for a moment whether that worked. */
function CopyButton({value, label, color: restColor = 'text.secondary'}: CopyButtonProps) {
    const {result, copy} = useCopy(value);
    const {title, Icon, color} = result ? RESULTS[result] : {title: label, Icon: ContentCopyRounded, color: restColor};

    return (
        <Tooltip title={title}>
            <IconButton
                onClick={(event) => {
                    // The row or card around it opens on click.
                    event.stopPropagation();
                    copy();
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
