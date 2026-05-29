import type {DashboardEvent, DashboardMetricCard, DashboardEventStatus, EventTab} from '@modules/dashboard/types';
import {dashboardEventsDummyData} from '@db/events/upcomingEvents';

export function getDashboardEvents(): DashboardEvent[] {
    return [...dashboardEventsDummyData];
}

export function getDashboardMetrics(events: DashboardEvent[]): DashboardMetricCard[] {
    const totalReservations = events.reduce((total, event) => total + event.reservations, 0);
    const expectedGuests = events.reduce((total, event) => total + event.expectedGuests, 0);
    const averageOccupancy = events.length > 0
        ? Math.round(events.reduce((total, event) => total + event.occupancyPercentage, 0) / events.length)
        : 0;
    const vipTables = events.reduce((total, event) => total + event.vipTablesReserved, 0);

    return [
        {
            id: 'metric-reservations',
            label: 'Reservations',
            value: totalReservations.toString(),
            description: 'Booked tables across upcoming events',
            tone: 'primary',
        },
        {
            id: 'metric-guests',
            label: 'Expected Guests',
            value: expectedGuests.toString(),
            description: 'Projected guest attendance this cycle',
            tone: 'gold',
        },
        {
            id: 'metric-occupancy',
            label: 'Average Occupancy',
            value: `${averageOccupancy}%`,
            description: 'Utilization based on table and floor capacity',
            tone: 'success',
        },
        {
            id: 'metric-vip',
            label: 'VIP Tables',
            value: vipTables.toString(),
            description: 'Reserved premium table inventory',
            tone: 'warning',
        },
    ];
}

export function getTodaysDayName(now: Date): string {
    return new Intl.DateTimeFormat('en-US', {weekday: 'long'}).format(now);
}

export function getTodaysDayNameLower(now: Date): string {
    return getTodaysDayName(now).toLowerCase();
}

export function getTodaysEvents(events: DashboardEvent[], now: Date): DashboardEvent[] {
    const todayDayName = getTodaysDayNameLower(now).toLowerCase();

    return events.filter((event) => event.category === todayDayName);
}

export function getEventTier(event: DashboardEvent, now: Date): number {
    if (event.status === 'live') {
        return 0;
    }

    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const eventDate = new Date(event.dateIso);
    const eventDay = new Date(eventDate.getFullYear(), eventDate.getMonth(), eventDate.getDate());
    const diffDays = Math.round((eventDay.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 1;

    if (diffDays === 1) return 2;

    if (diffDays <= 3) return 3;

    if (diffDays <= 7) return 4;

    return 5;
}

export function sortEventsByPriority(events: DashboardEvent[], now: Date): DashboardEvent[] {
    return [...events].sort((a, b) => {
        const tierA = getEventTier(a, now);
        const tierB = getEventTier(b, now);

        if (tierA !== tierB) {
            return tierA - tierB;
        }

        return new Date(a.dateIso).getTime() - new Date(b.dateIso).getTime();
    });
}

export function getFilteredUpcomingEvents(events: DashboardEvent[], now: Date): DashboardEvent[] {
    return sortEventsByPriority(events, now).filter((event) => {
        const tier = getEventTier(event, now);

        return tier <= 4;
    });
}

export function getCuratedUpcomingEvents(events: DashboardEvent[], now: Date): DashboardEvent[] {
    const sorted = sortEventsByPriority(events, now);
    // Only consider active events within a reasonable timeframe (tier <= 4, not cancelled)
    const candidates = sorted.filter((e) => e.status !== 'cancelled' && getEventTier(e, now) <= 4);
    const selected: DashboardEvent[] = [];
    const usedIds = new Set<string>();

    // 1. Today's highest priority event (tier 0 = live, tier 1 = today's date)
    const todayEvent = candidates.find((e) => {
        const tier = getEventTier(e, now);

        return tier === 0 || tier === 1;
    });

    if (todayEvent) {
        selected.push(todayEvent);
        usedIds.add(todayEvent.id);
    }

    // 2. Closest future event (first remaining in sorted priority order)
    const futureEvent = candidates.find((e) => !usedIds.has(e.id));

    if (futureEvent) {
        selected.push(futureEvent);
        usedIds.add(futureEvent.id);
    }

    // 3. Highest occupancy/VIP event from remaining (if slot available, max 3)
    if (selected.length < 3) {
        const remaining = candidates.filter((e) => !usedIds.has(e.id));

        if (remaining.length > 0) {
            const bestRemaining = remaining.reduce((best, current) => {
                const bestScore = best.occupancyPercentage + best.vipTablesReserved * 5;
                const currentScore = current.occupancyPercentage + current.vipTablesReserved * 5;

                return currentScore > bestScore ? current : best;
            });
            selected.push(bestRemaining);
        }
    }

    return selected;
}

export function filterEventsByName(events: DashboardEvent[], query: string): DashboardEvent[] {
    if (!query.trim()) {
        return events;
    }

    const lowerQuery = query.toLowerCase();

    return events.filter((event) => event.name.toLowerCase().includes(lowerQuery));
}

export function getEventsForTab(events: DashboardEvent[], tab: EventTab, now: Date): DashboardEvent[] {
    const sorted = sortEventsByPriority(events, now);

    if (tab === 'upcoming') {
        return getCuratedUpcomingEvents(sorted, now);
    }

    return sorted;
}

export function getNextEventCountdown(events: DashboardEvent[], now: Date): string | null {
    const sorted = sortEventsByPriority(events, now);
    const nextEvent = sorted.find((event) => {
        const eventDate = new Date(event.dateIso);

        return eventDate.getTime() > now.getTime() || event.status === 'live';
    });

    if (!nextEvent) {
        return null;
    }

    if (nextEvent.status === 'live') {
        return 'Event is LIVE';
    }

    const eventDate = new Date(`${nextEvent.dateIso}T${nextEvent.startTime}`);
    const diffMs = eventDate.getTime() - now.getTime();

    if (diffMs <= 0) {
        return 'Starting now';
    }

    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMinutes / 60);
    const remainingMinutes = diffMinutes % 60;

    if (diffHours < 1) {
        return `Event starts in ${diffMinutes}m`;
    }

    if (diffHours < 24) {
        const hours = diffHours;
        const mins = remainingMinutes;

        return `Event starts in ${hours}h ${mins}m`;
    }

    const dayName = new Intl.DateTimeFormat('en-US', {weekday: 'long'}).format(eventDate);

    return `${dayName} at ${nextEvent.startTime}`;
}

export function getStatusLabel(status: DashboardEventStatus): string {
    if (status === 'live') {
        return 'Live now';
    }

    if (status === 'cancelled') {
        return 'Cancelled';
    }

    return 'Scheduled';
}

export function getStatusTone(status: DashboardEventStatus): 'success' | 'warning' | 'error' {
    if (status === 'live') {
        return 'success';
    }

    if (status === 'cancelled') {
        return 'error';
    }

    return 'warning';
}

export function formatEventDate(dateIso: string): string {
    return new Intl.DateTimeFormat('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
    }).format(new Date(dateIso));
}

export function formatOperationsDate(now: Date): string {
    return new Intl.DateTimeFormat('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
    }).format(now);
}

export function getGreeting(now: Date): string {
    const hour = now.getHours();

    if (hour < 12) {
        return 'Good morning';
    }

    if (hour < 18) {
        return 'Good afternoon';
    }

    return 'Good evening';
}
