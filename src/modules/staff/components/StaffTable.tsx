import React from 'react';
import {
    Box,
    IconButton,
    TableCell,
    TableRow,
    Tooltip,
    Typography,
} from '@mui/material';
import {CalendarMonthOutlined, ChevronRight, EditOutlined} from '@mui/icons-material';

import DataTable, {headerCellSx} from '@modules/app/components/DataTable';
import StatusBadge from '@modules/app/components/StatusBadge';
import {formatDateTime} from '@utils/date-utils';
import type {StaffTableProps} from '@modules/staff/types';
import {STAFF_ROLE_LABELS} from '@modules/staff/types';
import {STATUS_STYLE} from '@modules/staff/styles/staffColors';

function StaffTable({staff, onEditStaff, onViewDetails}: StaffTableProps): React.JSX.Element {
    return (
        <>
            <DataTable header={(
                <>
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
                </>
            )}>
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
                            <StatusBadge
                                label={STATUS_STYLE[member.status].label}
                                dot={STATUS_STYLE[member.status].dot}
                                background={STATUS_STYLE[member.status].bg}
                                color={STATUS_STYLE[member.status].text}
                            />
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
            </DataTable>
        </>
    );
}

export default StaffTable;
