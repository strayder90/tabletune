import {useId, type ReactNode} from 'react';
import {Box, ButtonBase, Collapse} from '@mui/material';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import ExpandMore from '@mui/icons-material/ExpandMore';

export function InspectorSection({title, open, onToggle, children, icon, endIcon, library = false, testId}: {
    title: string; open: boolean; onToggle: () => void; children: ReactNode;
    icon?: ReactNode; endIcon?: ReactNode; library?: boolean; testId?: string;
}) {
    const id = useId();

    const chevron = open ? <ExpandMore fontSize='small'/> :
        library ? <ChevronRight fontSize='small'/> : <ChevronLeft fontSize='small'/>;

    return <Box data-testid={testId} sx={{borderTop: 1, borderColor: 'borderPrimary'}}>
        <ButtonBase aria-expanded={open} aria-controls={id} aria-label={library ? title.replace('&', 'and') + ' section' : undefined} onClick={onToggle}
            sx={{display: 'flex', justifyContent: 'flex-start', alignItems: 'center', gap: 1, width: '100%',
                px: 1.25, py: 1.15, borderRadius: 0, fontSize: 15, fontWeight: 600, color: 'text.primary',
                '&:hover': {bgcolor: 'action.hover'}}}>
            {!library && chevron}{icon}{title}{library && <Box sx={{display: 'flex', ml: 'auto'}}>{chevron}</Box>}
            {endIcon && <Box aria-hidden='true' sx={{display: 'flex', ml: 'auto', color: 'text.secondary'}}>{endIcon}</Box>}
        </ButtonBase>
        <Collapse in={open} timeout={200} unmountOnExit={library}>
            <Box id={id} sx={{pt: 1, pb: 2, ...(library ? {px: 1.75} : {})}}>{children}</Box>
        </Collapse>
    </Box>;
}
