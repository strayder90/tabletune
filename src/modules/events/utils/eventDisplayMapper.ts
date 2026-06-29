import type {Event} from '@/types/firestore';
import type {
    EventAccentColor,
    EventDisplayCategory,
    EventDisplayData,
    EventDisplayStatus,
} from '@modules/events/types';

const MONTH_ABBREVIATIONS: string[] = [
    'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
    'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC',
];

const EVENT_CATEGORY_DISPLAY_MAP: Record<string, EventDisplayCategory> = {
    concert: 'entertainment',
    'club-night': 'entertainment',
    'dinner-show': 'food_drink',
    comedy: 'entertainment',
    'private-party': 'special_event',
    sports: 'entertainment',
    theater: 'entertainment',
    other: 'special_event',
};

const EVENT_STATUS_DISPLAY_MAP: Record<string, EventDisplayStatus> = {
    draft: 'planning',
    published: 'confirmed',
    active: 'confirmed',
    completed: 'completed',
    cancelled: 'cancelled',
};

const DEFAULT_VENUE_NAME = 'Main Hall';

export function mapFirestoreEventToDisplayData(
    event: Event,
    venueName?: string
): EventDisplayData {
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
    const endTime = event.endDate.includes('T')
        ? event.endDate.split('T')[1]?.slice(0, 5) || ''
        : '';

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
        venue: venueName || DEFAULT_VENUE_NAME,
        category: EVENT_CATEGORY_DISPLAY_MAP[event.category ?? 'other'] || 'special_event',
        status: EVENT_STATUS_DISPLAY_MAP[event.status] || 'planning',
        guestsConfirmed: 0,
        guestsTotal: 0,
        hasFloorMap: !!event.floorMapSnapshotId,
    };
}

export function mapFirestoreEventsToDisplayData(
    events: Event[],
    venueNameMap?: Record<string, string>
): EventDisplayData[] {
    return events.map((event) =>
        mapFirestoreEventToDisplayData(event, venueNameMap?.[event.venueId])
    );
}
