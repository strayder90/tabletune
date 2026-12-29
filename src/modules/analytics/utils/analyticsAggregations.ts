import dayjs from 'dayjs';

import {ANALYTICS_ALL_EVENTS} from '@modules/analytics/types';
import {toDateKey} from '@modules/analytics/utils/analyticsDates';
import {buildGuestAnalytics} from '@modules/analytics/utils/analyticsGuestAggregations';
import type {
    AnalyticsDateRange,
    AnalyticsEventDatum,
    AnalyticsSource,
    AnalyticsStaffDatum,
    AnalyticsTeamRow,
    AnalyticsTopCreator,
    AnalyticsTrendPoint,
    AnalyticsViewModel,
} from '@modules/analytics/types';
import type {AppUser, Reservation} from '@/types/firestore';

const UNKNOWN_LABEL = 'Unknown';
const UNKNOWN_EVENT_LABEL = 'Unknown event';

function userLabel(user: AppUser): string {
    return `${user.firstName} ${user.lastName}`.trim() || user.email || user.id;
}

function share(count: number, total: number): number {
    if (total === 0) {
        return 0;
    }

    return Math.round((count / total) * 1000) / 10;
}

function compareCounts(
    a: {label: string; count: number; uid: string},
    b: {label: string; count: number; uid: string}
): number {
    if (b.count !== a.count) {
        return b.count - a.count;
    }

    return a.label.localeCompare(b.label) || a.uid.localeCompare(b.uid);
}

/** The bookings a report is about: made within the range, and for the chosen event. */
export function selectReservations(reservations: readonly Reservation[], range: AnalyticsDateRange, eventId: string): Reservation[] {
    return reservations.filter((reservation) => {
        const createdOn = toDateKey(reservation.createdAt);

        return createdOn >= range.start
            && createdOn <= range.end
            && (eventId === ANALYTICS_ALL_EVENTS || reservation.eventId === eventId);
    });
}

/**
 * Pure in-memory aggregation over the existing venue reads.
 *
 * No Firestore SDK, collection, index, or aggregate is introduced: the service
 * boundary supplies raw documents and this mapper turns them into the view
 * model the analytics UI consumes.
 */
export function buildAnalyticsViewModel(
    source: AnalyticsSource,
    venueId: string,
    range: AnalyticsDateRange,
    eventId: string,
    ownerId: string
): AnalyticsViewModel {
    const ownerUid = ownerId.trim();
    const roster = new Map<string, AppUser>();

    for (const user of source.users) {
        // Venue membership is the authoritative roster rule, with the venue's
        // owner included by UID because owners are not auto-assigned. Neither
        // role nor organizationId admits a user, and UIDs are deduplicated.
        if (user.isActive
            && (user.venueIds.includes(venueId) || (ownerUid !== '' && user.id === ownerUid))
            && !roster.has(user.id)) {
            roster.set(user.id, user);
        }
    }

    const eventLabels = new Map(source.events.map((event) => [event.id, event.name]));
    const reservations = selectReservations(source.reservations, range, eventId);

    const total = reservations.length;

    const countsByDay = new Map<string, number>();
    const staffCounts = new Map<string, number>();
    const eventCounts = new Map<string, number>();

    for (const reservation of reservations) {
        // One parse per matching reservation feeds every derived section. The
        // zero-filled trend below is then a Map lookup per day, not a re-scan.
        const createdOn = toDateKey(reservation.createdAt);
        countsByDay.set(createdOn, (countsByDay.get(createdOn) ?? 0) + 1);

        // Legacy documents can predate `reservedBy` entirely; treat a missing
        // reservation owner as the existing empty-UID (Unknown) bucket, never as a crash.
        const reservedByUid = typeof reservation.reservedBy === 'string' ? reservation.reservedBy.trim() : '';
        staffCounts.set(reservedByUid, (staffCounts.get(reservedByUid) ?? 0) + 1);
        eventCounts.set(reservation.eventId, (eventCounts.get(reservation.eventId) ?? 0) + 1);
    }

    const trend: AnalyticsTrendPoint[] = [];

    for (let day = 0; day < range.dayCount; day += 1) {
        const date = dayjs(range.start).add(day, 'day').format('YYYY-MM-DD');

        trend.push({
            date,
            label: dayjs(date).format('MMM D'),
            count: countsByDay.get(date) ?? 0,
        });
    }

    const byStaff: AnalyticsStaffDatum[] = [
        ...[...roster.values()].map((user) => {
            const count = staffCounts.get(user.id) ?? 0;

            return {uid: user.id, label: userLabel(user), count, share: share(count, total)};
        }),
        ...[...staffCounts.entries()]
            .filter(([uid]) => !roster.has(uid))
            .map(([uid, count]) => ({uid, label: UNKNOWN_LABEL, count, share: share(count, total)})),
    ].sort(compareCounts);

    const byEvent: AnalyticsEventDatum[] = [...eventCounts.entries()]
        .map(([id, count]) => ({
            eventId: id,
            label: eventLabels.get(id) || id || UNKNOWN_EVENT_LABEL,
            count,
        }))
        .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

    const teamRows: AnalyticsTeamRow[] = [...roster.values()]
        .map((user) => {
            const count = staffCounts.get(user.id) ?? 0;

            return {
                uid: user.id,
                label: userLabel(user),
                email: user.email,
                count,
                share: share(count, total),
            };
        })
        .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label) || a.uid.localeCompare(b.uid));

    const topCreatorEntry = [...staffCounts.entries()]
        .filter(([uid]) => roster.has(uid))
        .map(([uid, count]) => {
            const user = roster.get(uid) as AppUser;

            return {
                uid,
                label: userLabel(user),
                count,
                share: share(count, total),
            } satisfies AnalyticsTopCreator;
        })
        .sort(compareCounts)[0];

    const guestAnalytics = buildGuestAnalytics(reservations, source.guests);

    return {
        ...guestAnalytics,
        range,
        summary: {
            totalReservations: total,
            activeTeamMembers: roster.size,
            averagePerDay: range.dayCount > 0 ? Math.round((total / range.dayCount) * 10) / 10 : null,
            topCreator: topCreatorEntry && topCreatorEntry.count > 0 ? topCreatorEntry : null,
        },
        trend,
        byStaff,
        byEvent,
        teamRows,
        hasReservations: total > 0,
    };
}
