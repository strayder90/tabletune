import {Box, Stack} from '@mui/material';
import AdminPanelSettingsOutlined from '@mui/icons-material/AdminPanelSettingsOutlined';
import CalendarTodayRounded from '@mui/icons-material/CalendarTodayRounded';
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined';

import CopyButton from '@modules/app/components/CopyButton';
import DataTable from '@modules/app/components/DataTable';
import type {DataColumn} from '@modules/app/components/DataTable';
import RowEditAction from '@modules/app/components/RowEditAction';
import StaffStatusPill from '@modules/staff/components/StaffStatusPill';
import {STATUS_STYLE} from '@modules/staff/styles/staffColors';
import type {StaffMember, StaffTableProps} from '@modules/staff/types';
import {getRoleName} from '@modules/staff/utils/staffRole';
import {formatDateTime} from '@utils/date-utils';

const DATA_COLUMNS: DataColumn<StaffMember>[] = [
    {label: 'Name', render: (member) => `${member.firstName} ${member.lastName}`},
    {
        label: 'Email',
        from: 'md',
        copyable: true,
        // An address has no spaces to break at, so a long one would push the table off the screen.
        render: ({email}) => email && (
            <Stack direction='row' spacing={0.5} sx={{display: 'inline-flex', alignItems: 'center'}}>
                <Box component='span' sx={{maxWidth: {md: 180, lg: 230}, overflowWrap: 'break-word'}}>{email}</Box>
                <CopyButton value={email} label='Copy email' />
            </Stack>
        ),
    },
    {label: 'Role', Icon: AdminPanelSettingsOutlined, render: getRoleName},
    {label: 'Venues', from: 'md', Icon: StorefrontOutlined, render: (member) => member.venueNames?.join(', ')},
    {label: 'Created at', Icon: CalendarTodayRounded, render: (member) => formatDateTime(member.createdAt)},
    {label: 'Updated at', from: 'lg', Icon: CalendarTodayRounded, render: (member) => formatDateTime(member.updatedAt)},
    {label: 'Status', render: (member) => <StaffStatusPill status={member.status} />},
];

function StaffTable({staff, onEditStaff, canEditStaff, onViewDetails}: StaffTableProps) {
    return (
        <DataTable
            columns={[
                ...DATA_COLUMNS,
                // Without the staff UPDATE bit only the arrow stays: the row itself still opens the details.
                {label: '', render: (member) => <RowEditAction label='Edit user' onEdit={onEditStaff && (canEditStaff?.(member) ?? true) ? () => onEditStaff(member) : undefined} />},
            ]}
            rows={staff}
            getRowKey={(member) => member.id}
            getRowColor={(member) => STATUS_STYLE[member.status].dot}
            onRowClick={(member) => onViewDetails?.(member)}
        />
    );
}

export default StaffTable;
