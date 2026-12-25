import CalendarTodayRounded from '@mui/icons-material/CalendarTodayRounded';
import FlagOutlined from '@mui/icons-material/FlagOutlined';
import LocalBarOutlined from '@mui/icons-material/LocalBarOutlined';
import NightlifeOutlined from '@mui/icons-material/NightlifeOutlined';
import PlaceOutlined from '@mui/icons-material/PlaceOutlined';
import RestaurantOutlined from '@mui/icons-material/RestaurantOutlined';
import RoomServiceOutlined from '@mui/icons-material/RoomServiceOutlined';
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined';
import WeekendOutlined from '@mui/icons-material/WeekendOutlined';
import type {SvgIconComponent} from '@mui/icons-material';

import ActiveStatusPill from '@modules/app/components/ActiveStatusPill';
import CardMeta from '@modules/app/components/CardMeta';
import DataTable from '@modules/app/components/DataTable';
import type {DataColumn} from '@modules/app/components/DataTable';
import ListPagination from '@modules/app/components/ListPagination';
import RowEditAction from '@modules/app/components/RowEditAction';
import StatusPill from '@modules/app/components/StatusPill';
import type {VenuesTableProps} from '@modules/venues/types';
import type {Venue} from '@/types/firestore';
import {formatDateTime} from '@utils/date-utils';
import {activeStatusColor} from '@utils/mui/colorTokens';

const VENUE_TYPE_STYLES: Record<string, {color: string; Icon: SvgIconComponent}> = {
    nightclub: {color: '#8B5CF6', Icon: NightlifeOutlined},
    restaurant: {color: '#F59E0B', Icon: RestaurantOutlined},
    bar: {color: '#3B82F6', Icon: LocalBarOutlined},
    lounge: {color: '#EC4899', Icon: WeekendOutlined},
    catering: {color: '#10B981', Icon: RoomServiceOutlined},
};

const OTHER_TYPE_STYLE = {color: '#CBD5E1', Icon: StorefrontOutlined};

const DATA_COLUMNS: DataColumn<Venue>[] = [
    {label: 'Venue Name', render: (venue) => venue.name},
    {
        label: 'Type',
        render: ({type}) => {
            const {color, Icon} = VENUE_TYPE_STYLES[type.toLowerCase()] ?? OTHER_TYPE_STYLE;

            return <CardMeta wrap Icon={Icon}><StatusPill dot={false} label={type} color={color} /></CardMeta>;
        },
    },
    {label: 'Address', Icon: PlaceOutlined, render: (venue) => venue.address},
    {label: 'Created at', Icon: CalendarTodayRounded, render: (venue) => formatDateTime(venue.createdAt)},
    {
        label: 'Updated at',
        Icon: CalendarTodayRounded,
        render: ({createdAt, updatedAt}) => updatedAt !== createdAt && formatDateTime(updatedAt),
    },
    {label: 'Status', Icon: FlagOutlined, render: (venue) => <ActiveStatusPill active={venue.active} />},
];

function VenuesTable({venues, onVenueClick, isLoading, error, selectedVenueId, onEditVenue}: VenuesTableProps) {
    if (error || isLoading) return null;

    return (
        <>
            <DataTable
                columns={[
                    ...DATA_COLUMNS,
                    {
                        label: '',
                        render: (venue) => (
                            <RowEditAction label='Edit venue' onEdit={onEditVenue ? () => onEditVenue(venue) : undefined} />
                        ),
                    },
                ]}
                rows={venues}
                getRowKey={(venue) => venue.id}
                getRowColor={(venue) => activeStatusColor(venue.active)}
                isRowSelected={(venue) => venue.id === selectedVenueId}
                onRowClick={(venue) => onVenueClick(venue.id)}
            />
            <ListPagination total={venues.length} noun='venue' />
        </>
    );
}

export default VenuesTable;
