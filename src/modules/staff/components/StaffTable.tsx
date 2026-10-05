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

import {formatDateTime} from '@utils/date-utils';
import type {StaffTableProps} from '@modules/staff/types';
import {STAFF_ROLE_LABELS} from '@modules/staff/types';
import {STATUS_STYLE} from '@modules/staff/styles/staffColors';

const headerCellSx = {
    fontWeight: 600,
    color: 'text.secondary',
    fontSize: '0.75rem',
    letterSpacing: '0.5px',
    textTransform: 'uppercase' as const,
};

function StaffTable({staff, onEditStaff, onViewDetails}: StaffTableProps): React.JSX.Element {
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
                        <TableCell sx={{...headerCellSx, textAlign: 'center'}}>Name</TableCell>
                        <TableCell sx={{...headerCellSx, textAlign: 'center'}}>
                            Role
                        </TableCell>
                        <TableCell sx={{...headerCellSx, textAlign: 'center', display: {xs: 'none', md: 'table-cell'}}}>
                            Venues
                        </TableCell>
                        <TableCell sx={{...headerCellSx, textAlign: 'center'}}>
                            Created at
                        </TableCell>
                        <TableCell sx={{...headerCellSx, textAlign: 'center', display: {xs: 'none', md: 'table-cell'}}}>
                            Updated at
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
                            onClick={() => onViewDetails?.(member)}
                            sx={{
                                cursor: 'pointer',
                                borderColor: 'rgba(255, 255, 255, 0.04)',
                                borderBottom: index < staff.length - 1 ? '1px solid' : 'none',
                                '&:last-child td': {border: 0},
                            }}
                        >
                            <TableCell>
                                <Typography variant='body2' sx={{fontWeight: 600, color: 'text.primary'}}>
                                    {member.firstName} {member.lastName}
                                </Typography>
                            </TableCell>
                            <TableCell sx={{textAlign: 'center'}}>
                                <Typography variant='body2' color='text.primary'>
                                    {STAFF_ROLE_LABELS[member.role]}
                                </Typography>
                            </TableCell>
                            <TableCell sx={{textAlign: 'center'}}>
                                <Typography variant='body2' color='text.secondary'>
                                    {member.venueNames?.join(', ') || '—'}
                                </Typography>
                            </TableCell>
                            <TableCell sx={{textAlign: 'center'}}>
                                <Box sx={{display: 'inline-flex', alignItems: 'center', gap: 0.5}}>
                                    <CalendarMonthOutlined sx={{fontSize: 14, color: 'text.disabled'}} />
                                    <Typography variant='body2' color='text.disabled'>
                                        {formatDateTime(member.createdAt)}
                                    </Typography>
                                </Box>
                            </TableCell>
                            <TableCell sx={{textAlign: 'center', display: {xs: 'none', md: 'table-cell'}}}>
                                <Box sx={{display: 'inline-flex', alignItems: 'center', gap: 0.5}}>
                                    <CalendarMonthOutlined sx={{fontSize: 14, color: 'text.disabled'}} />
                                    <Typography variant='body2' color='text.disabled'>
                                        {formatDateTime(member.updatedAt)}
                                    </Typography>
                                </Box>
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
                                {/* Hidden, not disabled: without the staff
                                    UPDATE bit the edit affordance disappears
                                    entirely, leaving the row's own click as the
                                    READ-gated path into the details view. */}
                                {onEditStaff && (
                                    <Tooltip title='Edit user'>
                                        <IconButton
                                            size='small'
                                            className='edit-icon'
                                            onClick={(e) => { e.stopPropagation(); onEditStaff(member); }}
                                            sx={{
                                                color: 'primary.main',
                                            }}
                                        >
                                            <EditOutlined fontSize='small' />
                                        </IconButton>
                                    </Tooltip>
                                )}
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
