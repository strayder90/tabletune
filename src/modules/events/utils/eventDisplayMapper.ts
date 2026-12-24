import type {Event} from '@/types/firestore';
import {formatVenueTime, getEventPhase, getEventWindow, type VenueHours} from '@/utils/operations';
import type {
    EventAccentColor,
    EventDisplayData,
    EventDisplayStatus,
} from '@modules/events/types';

const MONTH_ABBREVIATIONS: string[] = [
    'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
    'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC',
];

const EVENT_STATUS_DISPLAY_MAP: Record<string, EventDisplayStatus> = {
    draft: 'draft',
    confirmed: 'confirmed',
    completed: 'completed',
    cancelled: 'cancelled',
};

const DEFAULT_VENUE_NAME = 'Main Hall';

function formatEntryPrice(price: number): string {
    return Number.isInteger(price) ? String(price) : price.toFixed(2);
}

export function mapFirestoreEventToDisplayData(
    event: Event,
    venueName: string | undefined,
    venue: VenueHours,
    now: number
): EventDisplayData {
    const window = getEventWindow(event, venue);
    const phase = getEventPhase(event, venue, now);
    const dateObj = new Date(event.startDate);
    const month = MONTH_ABBREVIATIONS[dateObj.getMonth()];
    const day = String(dateObj.getDate());
    const dateTime = dateObj.toLocaleDateString('en-US', {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    });
    const startTime = event.startDate.includes('T')
        ? event.startDate.split('T')[1]?.slice(0, 5) || ''
        : '';
    const endTime = window ? formatVenueTime(window.end, venue) : '';

    return {
        id: event.id,
        name: event.name,
        date: {
            month,
            day,
            accent: 'blue' as EventAccentColor,
        },
        dateIso: event.startDate.includes('T') ? event.startDate.split('T')[0] : event.startDate,
        dateTime,
        startTime,
        endTime,
        entryPrice: formatEntryPrice(event.entryPrice ?? 0),
        venue: venueName || DEFAULT_VENUE_NAME,
        categoryLabel: event.category || '',
        status: EVENT_STATUS_DISPLAY_MAP[event.status] || 'draft',
        guestsConfirmed: 0,
        guestsTotal: 0,
        guestsWaiting: 0,
        hasFloorMap: !!event.floorMapSnapshotId,
        floorMapName: event.floorMapName ?? '',
        // A draft or a cancelled event never runs, whatever the clock says.
        isActive: phase === 'live' && event.status === 'confirmed',
        isPast: phase === 'past',
    };
}

export function mapFirestoreEventsToDisplayData(
    events: Event[],
    venueNameMap: Record<string, string>,
    venue: VenueHours,
    now: number
): EventDisplayData[] {
    return events.map((event) =>
        mapFirestoreEventToDisplayData(event, venueNameMap[event.venueId], venue, now)
    );
}
