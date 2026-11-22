import type {
    AnalyticsGuestAnalytics,
    AnalyticsGuestFrequencyDatum,
    AnalyticsTopGuestDatum,
} from '@modules/analytics/types';
import type {GuestProfile, Reservation} from '@/types/firestore';

const UNKNOWN_GUEST_LABEL = 'Unknown guest';
const REPEAT_LABEL = 'Repeat';
const ONE_TIME_LABEL = 'One-time';
const TOP_GUEST_LIMIT = 8;
const REPEAT_THRESHOLD = 2;

/**
 * Mirrors the canonical `share()` in analyticsAggregations.ts. Importing that
 * helper here would create a module cycle because the canonical mapper calls
 * `buildGuestAnalytics`. Every caller here guarantees a non-zero denominator.
 */
function share(count: number, total: number): number {
    return Math.round((count / total) * 1000) / 10;
}

function guestLabel(guest: GuestProfile): string {

    // Legacy documents may omit name fields; interpolating them would yield "undefined undefined".
    const fullName = [guest.firstName, guest.lastName]
        .filter((part): part is string => typeof part === 'string' && part.trim().length > 0)
        .join(' ');

    return fullName || guest.email || guest.id || UNKNOWN_GUEST_LABEL;
}

function buildTopGuests(
    counts: Map<string, number>,
    guestsById: Map<string, GuestProfile>,
    total: number
): AnalyticsTopGuestDatum[] {
    return [...counts.entries()]
        .flatMap(([guestId, count]) => {
            const guest = guestsById.get(guestId);

            // Unresolved guest IDs stay in `total` but never enter the ranking.
            if (!guest) {
                return [];
            }

            return [{
                guestId,
                label: guestLabel(guest),
                count,
                share: share(count, total),
            }];
        })
        .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label) || a.guestId.localeCompare(b.guestId))
        .slice(0, TOP_GUEST_LIMIT);
}

function buildFrequency(
    counts: Map<string, number>,
    guestsById: Map<string, GuestProfile>
): AnalyticsGuestFrequencyDatum[] {
    let repeat = 0;
    let oneTime = 0;

    for (const [guestId, count] of counts) {
        if (!guestsById.has(guestId)) {
            continue;
        }

        if (count >= REPEAT_THRESHOLD) {
            repeat += 1;
        } else if (count === 1) {
            oneTime += 1;
        }
    }

    const classified = repeat + oneTime;

    if (classified === 0) {
        return [];
    }

    return [
        {key: 'repeat', label: REPEAT_LABEL, count: repeat, share: share(repeat, classified)},
        {key: 'oneTime', label: ONE_TIME_LABEL, count: oneTime, share: share(oneTime, classified)},
    ];
}

/**
 * Pure aggregation over the already date/event-filtered reservation set.
 *
 * The caller owns tenant, date and event scoping. This mapper never re-filters,
 * never reads `Reservation.date`/`Reservation.tag`, and does no I/O.
 */
export function buildGuestAnalytics(reservations: Reservation[], guests: GuestProfile[]): AnalyticsGuestAnalytics {
    const guestsById = new Map<string, GuestProfile>();

    for (const guest of guests) {
        if (guest.id && !guestsById.has(guest.id)) {
            guestsById.set(guest.id, guest);
        }
    }

    const total = reservations.length;
    const guestCounts = new Map<string, number>();

    for (const reservation of reservations) {
        const guestId = typeof reservation.guestId === 'string' ? reservation.guestId.trim() : '';

        if (guestId) {
            guestCounts.set(guestId, (guestCounts.get(guestId) ?? 0) + 1);
        }
    }

    return {
        topGuests: buildTopGuests(guestCounts, guestsById, total),
        guestFrequency: buildFrequency(guestCounts, guestsById),
    };
}
