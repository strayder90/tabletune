import {useId, useState} from 'react';
import type {ReactNode} from 'react';
import {Box, ButtonBase, Collapse, Stack, Typography} from '@mui/material';
import {ExpandMore} from '@mui/icons-material';
import type {SvgIconComponent} from '@mui/icons-material';

interface StaffFormSectionProps {
    title: string;
    description: string;
    Icon: SvgIconComponent;
    /** Control shown at the right end of the heading row. */
    action?: ReactNode;
    /** Folds the children away until the heading is pressed. */
    collapsible?: boolean;
    children?: ReactNode;
}

function StaffFormSection({title, description, Icon, action, collapsible = false, children}: StaffFormSectionProps) {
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
            {collapsible && <ExpandMore sx={{color: 'text.primary', transition: 'transform 0.2s', transform: expanded ? 'rotate(180deg)' : 'none'}} />}
        </Stack>
    );
    const content = children && <Box sx={{px: 1.75, pb: 1.5}}>{children}</Box>;

    return (
        <Box sx={{borderRadius: '14px', border: 1, borderColor: 'borderPrimary', bgcolor: 'glassBackground', overflow: 'hidden'}}>
            {collapsible ? (
                <>
                    <ButtonBase
                        onClick={() => setExpanded((prev) => !prev)}
                        aria-expanded={expanded}
                        aria-controls={contentId}
                        sx={{
                            display: 'block', width: '100%', textAlign: 'left', borderRadius: '14px',
                            '&:focus-visible': {outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2},
                        }}
                    >
                        {heading}
                    </ButtonBase>
                    <Collapse in={expanded} id={contentId}>{content}</Collapse>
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

export default StaffFormSection;
