import {memo} from 'react';
import {Stack} from '@mui/material';

import ListPagination from '@modules/app/components/ListPagination';
import ReservationCard from '@modules/reservations/components/ReservationCard';
import ReservationTable from '@modules/reservations/components/ReservationTable';
import type {ReservationDisplayData} from '@modules/reservations/types';

const PAGE_SIZE = 10;

interface ReservationsListProps {
    reservations: ReservationDisplayData[];
    /** Cards instead of a table. */
    isMobile: boolean;
    page: number;
    onPage: (page: number) => void;
    onOpen: (id: string) => void;
    /** Without these two their menu entries are missing. */
    onEdit?: (id: string) => void;
    onDelete?: (id: string) => void;
}

/** One page of reservations, with the way to the others. */
function ReservationsList({reservations, isMobile, page, onPage, onOpen, onEdit, onDelete}: ReservationsListProps) {
    // Clamped while rendering, so that a filter that removes the current page shows the last one left at once.
    const shownPage = Math.min(page, Math.max(1, Math.ceil(reservations.length / PAGE_SIZE)));
    const paged = reservations.slice((shownPage - 1) * PAGE_SIZE, shownPage * PAGE_SIZE);

    return (
        <>
            {isMobile ? (
                <Stack spacing={1.5}>
                    {paged.map((reservation) => (
                        <ReservationCard key={reservation.id} reservation={reservation} onOpen={onOpen} onEdit={onEdit} onDelete={onDelete} />
                    ))}
                </Stack>
            ) : <ReservationTable reservations={paged} onSelect={onOpen} onEdit={onEdit} onDelete={onDelete} />}
            <ListPagination total={reservations.length} noun='reservation'
                paging={{page: shownPage, pageSize: PAGE_SIZE, label: 'Reservation pagination', onChange: onPage}} />
        </>
    );
}

export default memo(ReservationsList);
