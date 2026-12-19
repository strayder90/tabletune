import {formatDateMedium} from '@utils/date-utils';
import type {Event} from '@/types/firestore';

const EVENT_STATUS_STYLES: Record<string, {dot: string; bg: string; label: string}> = {
    draft: {dot: '#F59E0B', bg: 'rgba(245, 158, 11, 0.12)', label: 'Draft'},
    confirmed: {dot: '#4CAF50', bg: 'rgba(76, 175, 80, 0.12)', label: 'Confirmed'},
    completed: {dot: '#2196F3', bg: 'rgba(33, 150, 243, 0.12)', label: 'Completed'},
    cancelled: {dot: '#9E9E9E', bg: 'rgba(158, 158, 158, 0.10)', label: 'Cancelled'},
};

export function getEventStatusStyle(status: string) {
    return EVENT_STATUS_STYLES[status] ?? EVENT_STATUS_STYLES.draft;
}

export function getEventTableDetails(
    event: Pick<Event, 'startDate' | 'venueId' | 'floorMapSnapshotId'>,
    venueNames: Record<string, string>,
    floorMapNames: Record<string, string>
) {
    const hasFloorMap = Boolean(event.floorMapSnapshotId);

    return {
        dateStr: formatDateMedium(event.startDate),
        timeStr: event.startDate.includes('T') ? event.startDate.split('T')[1]?.slice(0, 5) || '—' : '—',
        venueName: venueNames[event.venueId] || '—',
        hasFloorMap,
        floorMapName: event.floorMapSnapshotId ? floorMapNames[event.floorMapSnapshotId] ?? 'Yes' : 'No',
    };
}
