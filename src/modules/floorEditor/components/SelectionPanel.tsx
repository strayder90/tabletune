import type {ReactNode} from 'react';
import {Box, Button, Tooltip, Typography} from '@mui/material';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import {ArrowDownToLine, ArrowUpToLine, Group, Ungroup} from 'lucide-react';

interface SelectionPanelProps {
    count: number;
    canEditFloor: boolean;
    canDuplicate: boolean;
    canDelete: boolean;
    canGroup: boolean;
    canUngroup: boolean;
    onGroup: () => void;
    onUngroup: () => void;
    onDuplicate: () => void;
    onDelete: () => void;
    onLock: () => void;
    onReorder: (end: 'front' | 'back') => void;
}

/** Properties shown while several objects are selected. */
export function SelectionPanel({count, canEditFloor, canDuplicate, canDelete, canGroup, canUngroup,
    onGroup, onUngroup, onDuplicate, onDelete, onLock, onReorder}: SelectionPanelProps) {
    function action(label: string, icon: ReactNode, onClick: () => void,
        {shortcut = '', disabled = false, danger = false}: {shortcut?: string; disabled?: boolean; danger?: boolean} = {}) {
        return <Tooltip title={shortcut} placement={danger ? 'bottom' : 'top'} arrow>
            <Box component='span' sx={danger ? {gridColumn: '1 / -1'} : undefined}><Button fullWidth variant='outlined' color={danger ? 'error' : 'inherit'} startIcon={icon} disabled={disabled} onClick={onClick}>
                {label}
            </Button></Box>
        </Tooltip>;
    }

    return <Box sx={{px: 2, display: 'grid', gap: 1.5}}>
        <Typography variant='h6'>{count} selected</Typography>
        <Typography variant='body2' color='text.secondary'>
            Drag one of them to move them all. Align and distribute them under Tools in the library.
        </Typography>
        <Box sx={{display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 1,
            '& .MuiButton-root': {textTransform: 'none', minWidth: 0, px: 0.5}}}>
            {canEditFloor && <>
                {action('Group', <Group size={16}/>, onGroup, {shortcut: 'Ctrl + G', disabled: !canGroup})}
                {action('Ungroup', <Ungroup size={16}/>, onUngroup, {shortcut: 'Ctrl + Shift + G', disabled: !canUngroup})}
                {action('Send to back', <ArrowDownToLine size={16}/>, () => onReorder('back'))}
                {action('Bring to front', <ArrowUpToLine size={16}/>, () => onReorder('front'))}
                {action('Lock', <LockOutlined/>, onLock)}
            </>}
            {canDuplicate && action('Duplicate', <ContentCopyOutlined/>, onDuplicate, {shortcut: 'Ctrl + D'})}
            {canDelete && action('Delete', <DeleteOutlined/>, onDelete, {shortcut: 'Delete', danger: true})}
        </Box>
    </Box>;
}
