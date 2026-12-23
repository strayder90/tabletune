import {useId, type ReactNode} from 'react';
import {Box, ButtonBase, Collapse} from '@mui/material';
import {ChevronLeft, ExpandMore} from '@mui/icons-material';

export function InspectorSection({title, open, onToggle, children}: {
    title: string; open: boolean; onToggle: () => void; children: ReactNode;
}) {
    const id = useId();

    return <Box sx={{borderTop: 1, borderColor: 'borderPrimary'}}>
        <ButtonBase aria-expanded={open} aria-controls={id} onClick={onToggle}
            sx={{display: 'flex', justifyContent: 'flex-start', gap: 1, width: 'calc(100% - 16px)', mx: 1,
                px: 1, py: 1.6, borderRadius: 1.5, fontSize: 15, fontWeight: 600, color: 'text.primary',
                '&:hover': {bgcolor: 'action.hover'}}}>
            {open ? <ExpandMore fontSize='small'/> : <ChevronLeft fontSize='small'/>}{title}
        </ButtonBase>
        <Collapse in={open}><Box id={id} sx={{pb: 1.5}}>{children}</Box></Collapse>
    </Box>;
}
