import type {ReactNode} from 'react';
import {IconButton, Tooltip} from '@mui/material';
import type {SxProps, Theme} from '@mui/material';
import InfoOutlined from '@mui/icons-material/InfoOutlined';

interface InfoTooltipProps {
    /** Names the button for screen readers, such as "About guests". */
    label: string;
    sx?: SxProps<Theme>;
    /** The explanation. */
    children: ReactNode;
}

/** Info icon that explains something on hover, focus or tap. */
function InfoTooltip({label, sx, children}: InfoTooltipProps) {
    return (
        <Tooltip
            title={children}
            placement='top'
            arrow
            describeChild
            enterTouchDelay={0}
            leaveTouchDelay={6000}
            // Solid, so the page behind does not show through the text.
            slotProps={{tooltip: {sx: {bgcolor: 'grey.800'}}, arrow: {sx: {color: 'grey.800'}}}}
        >
            {/* The click is stopped, so a tap inside a clickable card only opens the explanation. */}
            <IconButton size='small' aria-label={label} onClick={(e) => e.stopPropagation()} sx={sx}>
                <InfoOutlined fontSize='small' />
            </IconButton>
        </Tooltip>
    );
}

export default InfoTooltip;
