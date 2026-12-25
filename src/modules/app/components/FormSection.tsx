import {useId, useState} from 'react';
import type {ReactNode} from 'react';
import {Box, ButtonBase, Collapse, Stack, Typography} from '@mui/material';
import ExpandMore from '@mui/icons-material/ExpandMore';
import type {SvgIconComponent} from '@mui/icons-material';

interface FormSectionProps {
    title: string;
    description: string;
    Icon: SvgIconComponent;
    /** Control shown at the right end of the heading row. */
    action?: ReactNode;
    /** Folds the children away until the heading is pressed. */
    collapsible?: boolean;
    /** Puts the children below the panel, as wide as the panel itself. For cards that bring their own frame. */
    detached?: boolean;
    children?: ReactNode;
}

function FormSection({title, description, Icon, action, collapsible = false, detached = false, children}: FormSectionProps) {
    const contentId = useId();
    const [expanded, setExpanded] = useState(false);

    const heading = (
        <Stack direction='row' spacing={1.75} sx={{alignItems: 'center', width: '100%', px: 1.75, py: 1.5}}>
            <Icon sx={{fontSize: 24, color: 'text.primary'}} />
            <Box sx={{flex: 1, minWidth: 0}}>
                <Typography variant='body2' sx={{fontWeight: 700}}>{title}</Typography>
                <Typography variant='caption' noWrap={collapsible} sx={{display: 'block', color: 'text.secondary'}}>{description}</Typography>
            </Box>
            {action}
            {collapsible && <ExpandMore sx={{color: 'text.primary', transition: 'transform 0.2s', transform: expanded ? 'none' : 'rotate(-90deg)'}} />}
        </Stack>
    );
    const content = children && <Box sx={detached ? {pt: 1} : {px: 1.75, pb: 1.5}}>{children}</Box>;
    const panelSx = {borderRadius: '14px', border: 1, borderColor: 'borderPrimary', bgcolor: 'glassBackground', overflow: 'hidden'} as const;

    return (
        <Box sx={detached ? undefined : panelSx}>
            {collapsible ? (
                <>
                    <ButtonBase
                        onClick={() => setExpanded((prev) => !prev)}
                        aria-expanded={expanded}
                        aria-controls={contentId}
                        sx={{
                            ...(detached && panelSx), display: 'block', width: '100%', textAlign: 'left', borderRadius: '14px',
                            '&:focus-visible': {outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2},
                        }}
                    >
                        {heading}
                    </ButtonBase>
                    <Collapse in={expanded} id={contentId} unmountOnExit>{content}</Collapse>
                </>
            ) : (
                <>
                    {heading}
                    {content}
                </>
            )}
        </Box>
    );
}

export default FormSection;
