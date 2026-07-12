import type {
    EventAccentColor,
    EventDisplayData,
    EventDisplayStatus,
    EventTab,
} from '@modules/events/types';

// ── Status display labels ──

export const statusDisplayLabels: Record<EventDisplayStatus, string> = {
    draft: 'Draft',
    confirmed: 'Confirmed',
    cancelled: 'Cancelled',
    completed: 'Completed',
};

// ── Status colors ──

export const statusColors: Record<EventDisplayStatus, string> = {
    draft: '#F59E0B',
    confirmed: '#22C55E',
    cancelled: '#EF4444',
    completed: '#94A3B8',
};

// ── Status background colors (soft) ──

export const statusBackgroundColors: Record<EventDisplayStatus, string> = {
    draft: 'rgba(245, 158, 11, 0.12)',
    confirmed: 'rgba(34, 197, 94, 0.12)',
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

// ── Filter events by tab ──

export function filterEventsByTab(
    events: EventDisplayData[],
    tab: EventTab,
    now: Date
): EventDisplayData[] {
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    switch (tab) {
        case 'today':
            return events.filter((e) => e.dateIso === todayIso);
        case 'past':
            return events.filter((e) => {
                const eventDate = new Date(e.dateIso + 'T00:00:00');

                return eventDate < todayStart || e.status === 'completed';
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
