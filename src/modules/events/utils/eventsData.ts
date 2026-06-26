import {dashboardEventsDummyData} from '@db/events/upcomingEvents';
import type {DashboardEvent, DashboardEventCategory} from '@modules/dashboard/types';
import type {
    EventAccentColor,
    EventDisplayCategory,
    EventDisplayData,
    EventDisplayStatus,
    EventTab,
} from '@modules/events/types';

// ── Category accent color mapping ──

const categoryAccentMap: Record<DashboardEventCategory, EventAccentColor> = {
    monday: 'blue',
    tuesday: 'green',
    wednesday: 'purple',
    thursday: 'orange',
    friday: 'blue',
    saturday: 'purple',
    sunday: 'orange',
    special: 'green',
};

// ── Category display labels ──

export const categoryDisplayLabels: Record<EventDisplayCategory, string> = {
    entertainment: 'Entertainment',
    business: 'Business',
    food_drink: 'Food & Drink',
    special_event: 'Special Event',
};

// ── Status display labels ──

export const statusDisplayLabels: Record<EventDisplayStatus, string> = {
    confirmed: 'Confirmed',
    planning: 'Planning',
    cancelled: 'Cancelled',
    completed: 'Completed',
};

// ── Status colors ──

export const statusColors: Record<EventDisplayStatus, string> = {
    confirmed: '#22C55E',
    planning: '#F59E0B',
    cancelled: '#EF4444',
    completed: '#94A3B8',
};

// ── Status background colors (soft) ──

export const statusBackgroundColors: Record<EventDisplayStatus, string> = {
    confirmed: 'rgba(34, 197, 94, 0.12)',
    planning: 'rgba(245, 158, 11, 0.12)',
    cancelled: 'rgba(239, 68, 68, 0.12)',
    completed: 'rgba(148, 163, 184, 0.12)',
};

// ── Accent color hex values ──

export const accentColorValues: Record<EventAccentColor, string> = {
    blue: '#3B82F6',
    orange: '#F59E0B',
    green: '#22C55E',
    purple: '#8B5CF6',
};

// ── Category → DisplayCategory mapping based on event day or type ──

function mapToDisplayCategory(category: DashboardEventCategory): EventDisplayCategory {
    if (category === 'special') {
        return 'special_event';
    }

    // Weekend categories map to entertainment
    if (category === 'friday' || category === 'saturday' || category === 'sunday') {
        return 'entertainment';
    }

    // Weekday map to business events
    return 'business';
}

// ── Status mapping ──

function mapToDisplayStatus(status: DashboardEvent['status']): EventDisplayStatus {
    switch (status) {
        case 'live':
            return 'confirmed';
        case 'scheduled':
            return 'planning';
        case 'cancelled':
            return 'cancelled';
    }
}

// ── Month abbreviation ──

const monthAbbreviations: string[] = [
    'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
    'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC',
];

// ── Venue name constant ──

const DEFAULT_VENUE = 'Main Hall';

// ── Events with assigned floor maps ──

const eventsWithFloorMaps: Set<string> = new Set([
    'evt-balkan-night',
    'evt-techno-saturday',
    'evt-vip-sunday',
]);

// ── Get events display data from dummy data ──

export function getEventsDisplayData(): EventDisplayData[] {
    return dashboardEventsDummyData.map(mapEventToDisplayData);
}

function mapEventToDisplayData(event: DashboardEvent): EventDisplayData {
    const dateObj = new Date(event.dateIso + 'T12:00:00');
    const month = monthAbbreviations[dateObj.getMonth()];
    const day = String(dateObj.getDate());

    const dateTime = dateObj.toLocaleDateString('en-US', {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    });

    return {
        id: event.id,
        name: event.name,
        date: {
            month,
            day,
            accent: categoryAccentMap[event.category],
        },
        dateIso: event.dateIso,
        dateTime,
        startTime: event.startTime,
        endTime: event.endTime,
        venue: DEFAULT_VENUE,
        category: mapToDisplayCategory(event.category),
        status: mapToDisplayStatus(event.status),
        guestsConfirmed: event.reservations,
        guestsTotal: event.expectedGuests,
        hasFloorMap: eventsWithFloorMaps.has(event.id),
    };
}

// ── Filter events by tab ──

export function filterEventsByTab(
    events: EventDisplayData[],
    tab: EventTab,
    now: Date
): EventDisplayData[] {
    switch (tab) {
        case 'upcoming':
            return events.filter((e) => {
                const eventDate = new Date(e.dateIso + 'T00:00:00');

                return eventDate >= now && e.status !== 'cancelled' && e.status !== 'completed';
            });
        case 'past':
            return events.filter((e) => {
                const eventDate = new Date(e.dateIso + 'T00:00:00');

                return eventDate < now || e.status === 'completed';
            });
        case 'all':
        default:
            return events;
    }
}

// ── Filter events by search query ──

export function filterEventsBySearch(
    events: EventDisplayData[],
    query: string
): EventDisplayData[] {
    const trimmed = query.trim();

    if (!trimmed) {
        return events;
    }
    const lowerQuery = trimmed.toLowerCase();

    return events.filter(
        (e) =>
            e.name.toLowerCase().includes(lowerQuery) ||
            e.venue.toLowerCase().includes(lowerQuery) ||
            e.dateTime.toLowerCase().includes(lowerQuery)
    );
}
