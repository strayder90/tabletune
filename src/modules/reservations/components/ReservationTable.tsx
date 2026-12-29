import {memo} from 'react';
import {MenuItem} from '@mui/material';
import AccessTimeRounded from '@mui/icons-material/AccessTimeRounded';
import CalendarTodayRounded from '@mui/icons-material/CalendarTodayRounded';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import GroupRounded from '@mui/icons-material/GroupRounded';
import PersonOutlined from '@mui/icons-material/PersonOutlined';

import CardMenu from '@modules/app/components/CardMenu';
import DataTable from '@modules/app/components/DataTable';
import type {DataColumn} from '@modules/app/components/DataTable';
import ReservationStatusPill from '@modules/reservations/components/ReservationStatusPill';
import ReservationTagChip from '@modules/reservations/components/ReservationTagChip';
import type {ReservationDisplayData} from '@modules/reservations/types';
import {reservationStatusStyle} from '@modules/reservations/types';
import {formatDateTime} from '@utils/date-utils';

interface ReservationTableProps {
    reservations: ReservationDisplayData[];
    onSelect: (id: string) => void;
    onEdit?: (id: string) => void;
    onDelete?: (id: string) => void;
}

const BOOKING_COLUMNS: DataColumn<ReservationDisplayData>[] = [
    {label: 'Time', Icon: AccessTimeRounded, render: (r) => r.time},
    {label: 'People', Icon: GroupRounded, render: (r) => r.partySize},
];

const DETAIL_COLUMNS: DataColumn<ReservationDisplayData>[] = [
    {label: 'Notes', from: 'md', render: (r) => r.notes && '✓'},
    {label: 'Creator', from: 'lg', Icon: PersonOutlined, render: (r) => r.creatorName},
    {label: 'Created At', from: 'lg', Icon: CalendarTodayRounded, render: (r) => formatDateTime(r.createdAt)},
    // Same wording as the status cards above the list, which count a restaurant booking as Pending.
    {label: 'Status', render: (r) => <ReservationStatusPill status={r.status} />},
];

function ReservationTable({reservations, onSelect, onEdit, onDelete}: ReservationTableProps) {
    const columns: DataColumn<ReservationDisplayData>[] = [
        {label: 'Name', render: (r) => r.guestName},
        // The day the guests come, unlike Created At.
        {label: 'Date', Icon: CalendarTodayRounded, render: (r) => r.date},
        ...BOOKING_COLUMNS,
        {label: 'Tag', render: (r) => r.tag && <ReservationTagChip tag={r.tag} />},
        ...DETAIL_COLUMNS,
    ];

    // The menu holds only the write actions, so without them the column goes away.
    if (onEdit || onDelete) {
        columns.push({
            label: 'Actions',
            render: ({id, guestName}) => (
                <CardMenu label={`Actions for ${guestName}`}>
                    {onEdit && (
                        <MenuItem onClick={() => onEdit(id)}>
                            <EditOutlined sx={{fontSize: 18, mr: 1.5, color: 'primary.main'}} />
                            Edit
                        </MenuItem>
                    )}
                    {onDelete && (
                        <MenuItem onClick={() => onDelete(id)}>
                            <DeleteOutlined sx={{fontSize: 18, mr: 1.5, color: 'error.main'}} />
                            Delete
                        </MenuItem>
                    )}
                </CardMenu>
            ),
        });
    }

    return (
        <DataTable
            columns={columns}
            rows={reservations}
            getRowKey={(r) => r.id}
            getRowColor={(r) => reservationStatusStyle(r.status).dot}
            onRowClick={(r) => onSelect(r.id)}
        />
    );
}

export default memo(ReservationTable);
