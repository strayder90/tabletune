import type {
    EventAccentColor,
    EventDisplayData,
    EventDisplayStatus,
    EventTab,
} from '@modules/events/types';
import {
    ACCENT_BLUE,
    ACCENT_ORANGE,
    ACCENT_GREEN,
    ACCENT_PURPLE,
} from '@utils/mui/colorTokens';

// ── Status display labels ──

export const statusDisplayLabels: Record<EventDisplayStatus, string> = {
    draft: 'Draft',
    confirmed: 'Confirmed',
    cancelled: 'Cancelled',
    completed: 'Completed',
};

// ── Status colors ──

export const statusColors: Record<EventDisplayStatus, string> = {
    draft: ACCENT_ORANGE,
    confirmed: ACCENT_GREEN,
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
    blue: ACCENT_BLUE,
    orange: ACCENT_ORANGE,
    green: ACCENT_GREEN,
    purple: ACCENT_PURPLE,
};

// ── Filter events by tab ──

export function filterEventsByTab(
    events: EventDisplayData[],
    tab: EventTab,
    now: Date
): EventDisplayData[] {
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    switch (tab) {
        case 'active':
            return events.filter((e) => e.isActive === true);
        case 'upcoming':
            return events.filter((e) => e.dateIso > todayIso && !e.isActive);
        case 'past':
            return events.filter((e) => e.dateIso < todayIso && !e.isActive);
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
