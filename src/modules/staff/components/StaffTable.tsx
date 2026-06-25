import React from 'react';
import {
    Box,
    IconButton,
    Paper,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Tooltip,
    Typography,
} from '@mui/material';
import {CalendarMonthOutlined, ChevronRight, EditOutlined} from '@mui/icons-material';

import type {StaffTableProps, StaffStatus} from '../types';
import {STAFF_ROLE_LABELS} from '../types';

const STATUS_STYLE: Record<StaffStatus, {dot: string; bg: string; label: string; text: string}> = {
    active: {
        dot: '#4CAF50',
        bg: 'rgba(76, 175, 80, 0.12)',
        label: 'Active',
        text: '#4CAF50',
    },
    pending: {
        dot: '#FFA726',
        bg: 'rgba(255, 167, 38, 0.12)',
        label: 'Pending',
        text: '#FFA726',
    },
    disabled: {
        dot: '#9E9E9E',
        bg: 'rgba(158, 158, 158, 0.10)',
        label: 'Disabled',
        text: '#9E9E9E',
    },
};

const headerCellSx = {
    fontWeight: 600,
    color: 'text.secondary',
    fontSize: '0.75rem',
    letterSpacing: '0.5px',
    textTransform: 'uppercase' as const,
};

function StaffTable({staff, onEditStaff}: StaffTableProps): React.JSX.Element {
    return (
        <TableContainer
            component={Paper}
            sx={{
                bgcolor: 'background.paper',
                borderRadius: 2,
                border: '1px solid',
                borderColor: 'rgba(255, 255, 255, 0.05)',
                overflow: 'hidden',
            }}
        >
            <Table>
                <TableHead
                    sx={{
                        '&& .MuiTableRow-root': {
                            bgcolor: 'rgba(18, 22, 33, 0.85)',
                        },
                    }}
                >
                    <TableRow
                        sx={{
                            '& .MuiTableCell-root': {px: 1.5, py: 2},
                        }}
                    >
                        <TableCell sx={{headerCellSx, textAlign: 'center'}}>Name</TableCell>
                        <TableCell sx={{...headerCellSx, textAlign: 'center', display: {xs: 'none', md: 'table-cell'}}}>
                            Email
                        </TableCell>
                        <TableCell sx={{...headerCellSx, textAlign: 'center'}}>
                            Role
                        </TableCell>
                        <TableCell sx={{...headerCellSx, display: {xs: 'none', md: 'table-cell'}}}>
                            Venue
                        </TableCell>
                        <TableCell sx={{...headerCellSx, textAlign: 'center'}}>
                            Created at
                        </TableCell>
                        <TableCell sx={{...headerCellSx, textAlign: 'center', display: {xs: 'none', md: 'table-cell'}}}>
                            Updated at
                        </TableCell>
                        <TableCell sx={{...headerCellSx, textAlign: 'center', display: {xs: 'none', md: 'table-cell'}}}>
                            Created by
                        </TableCell>
                        <TableCell sx={{...headerCellSx, textAlign: 'center', display: {xs: 'none', md: 'table-cell'}}}>
                            Updated by
                        </TableCell>
                        <TableCell sx={{...headerCellSx, textAlign: 'center'}}>
                            Status
                        </TableCell>
                        <TableCell sx={{width: 40}} />
                    </TableRow>
                </TableHead>
                <TableBody>
                    {staff.map((member, index) => (
                        <TableRow
                            key={member.id}
                            hover
                            sx={{
                                borderColor: 'rgba(255, 255, 255, 0.04)',
                                borderBottom: index < staff.length - 1 ? '1px solid' : 'none',
                            }}
                        >
                            <TableCell>
                                <Typography variant='body2' sx={{fontWeight: 600, color: 'text.primary'}}>
                                    {member.firstName} {member.lastName}
                                </Typography>
                            </TableCell>
                            <TableCell sx={{display: {xs: 'none', md: 'table-cell', textAlign: 'center'}}}>
                                <Typography variant='body2' color='text.secondary'>
                                    {member.email}
                                </Typography>
                            </TableCell>
                            <TableCell sx={{textAlign: 'center'}}>
                                <Typography variant='body2' color='text.primary'>
                                    {STAFF_ROLE_LABELS[member.role]}
                                </Typography>
                            </TableCell>
                            <TableCell sx={{display: {xs: 'none', md: 'table-cell', textAlign: 'center'}}}>
                                <Typography variant='body2' color='text.secondary'>
                                    {member.venueName ?? '—'}
                                </Typography>
                            </TableCell>
                            <TableCell sx={{textAlign: 'center'}}>
                                <Box sx={{display: 'inline-flex', alignItems: 'center', gap: 0.5}}>
                                    <CalendarMonthOutlined sx={{fontSize: 14, color: 'text.disabled'}} />
                                    <Typography variant='body2' color='text.disabled'>
                                        {member.createdAt}
                                    </Typography>
                                </Box>
                            </TableCell>
                            <TableCell sx={{textAlign: 'center', display: {xs: 'none', md: 'table-cell'}}}>
                                {member.updatedAt ? (
                                    <Box sx={{display: 'inline-flex', alignItems: 'center', gap: 0.5}}>
                                        <CalendarMonthOutlined sx={{fontSize: 14, color: 'text.disabled'}} />
                                        <Typography variant='body2' color='text.disabled'>
                                            {member.updatedAt}
                                        </Typography>
                                    </Box>
                                ) : (
                                    <Typography variant='body2' color='text.disabled'>
                                        —
                                    </Typography>
                                )}
                            </TableCell>
                            <TableCell sx={{textAlign: 'center', display: {xs: 'none', md: 'table-cell'}}}>
                                <Typography variant='caption' color='text.disabled'>
                                    {member.createdBy || '—'}
                                </Typography>
                            </TableCell>
                            <TableCell sx={{textAlign: 'center', display: {xs: 'none', md: 'table-cell'}}}>
                                <Typography variant='caption' color='text.disabled'>
                                    {member.updatedBy || '—'}
                                </Typography>
                            </TableCell>
                            <TableCell sx={{textAlign: 'center'}}>
                                <Box
                                    sx={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 0.75,
                                        px: 1.25,
                                        py: 0.5,
                                        borderRadius: 1.5,
                                        bgcolor: STATUS_STYLE[member.status].bg,
                                    }}
                                >
                                    <Box
                                        sx={{
                                            width: 8,
                                            height: 8,
                                            borderRadius: '50%',
                                            bgcolor: STATUS_STYLE[member.status].dot,
                                            flexShrink: 0,
                                            boxShadow: `0 0 4px ${STATUS_STYLE[member.status].dot}40`,
                                        }}
                                    />
                                    <Typography
                                        variant='caption'
                                        sx={{
                                            fontWeight: 600,
                                            fontSize: '0.7rem',
                                            letterSpacing: '0.3px',
                                            color: STATUS_STYLE[member.status].text,
                                            textTransform: 'uppercase' as const,
                                            lineHeight: 1,
                                        }}
                                    >
                                        {STATUS_STYLE[member.status].label}
                                    </Typography>
                                </Box>
                            </TableCell>
                            <TableCell sx={{width: 40, textAlign: 'center'}}>
                                <Tooltip title='Edit user'>
                                    <IconButton
                                        size='small'
                                        className='edit-icon'
                                        onClick={() => onEditStaff?.(member)}
                                        sx={{
                                            color: 'primary.main',
                                        }}
                                    >
                                        <EditOutlined fontSize='small' />
                                    </IconButton>
                                </Tooltip>
                                <ChevronRight
                                    sx={{
                                        fontSize: 20,
                                        color: 'text.disabled',
                                    }}
                                />
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </TableContainer>
    );
}

export default StaffTable;
