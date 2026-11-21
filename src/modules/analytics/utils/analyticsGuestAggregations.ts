import type {
    AnalyticsGuestAnalytics,
    AnalyticsGuestFrequencyDatum,
    AnalyticsGuestTagDatum,
    AnalyticsTopGuestDatum,
} from '@modules/analytics/types';
import type {GuestProfile, GuestTag, Reservation} from '@/types/firestore';

const UNKNOWN_GUEST_LABEL = 'Unknown guest';
const UNTAGGED_GUEST_TAG = 'Untagged';
const REPEAT_LABEL = 'Repeat';
const ONE_TIME_LABEL = 'One-time';
const GUEST_TAG_VALUES: readonly GuestTag[] = ['VIP', 'Influencer', 'Regular', 'High Spender'];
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

function buildTagMix(counts: Map<AnalyticsGuestTagDatum['tag'], number>, total: number): AnalyticsGuestTagDatum[] {
    return [...counts.entries()]
        .map(([tag, count]) => ({tag, label: tag, count, share: share(count, total)}))
        .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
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
    const tagCounts = new Map<AnalyticsGuestTagDatum['tag'], number>();

    for (const reservation of reservations) {
        const guestId = typeof reservation.guestId === 'string' ? reservation.guestId.trim() : '';

        if (guestId) {
            guestCounts.set(guestId, (guestCounts.get(guestId) ?? 0) + 1);
        }

        const guest = guestId ? guestsById.get(guestId) : undefined;

        // Legacy documents may predate `tags` or hold a corrupted non-array value.
        const storedTags: GuestTag[] | undefined = guest?.tags;
        const tags: GuestTag[] = Array.isArray(storedTags) ? storedTags : [];

        if (!guest || tags.length === 0) {
            tagCounts.set(UNTAGGED_GUEST_TAG, (tagCounts.get(UNTAGGED_GUEST_TAG) ?? 0) + 1);
            continue;
        }

        // Bounded by the four-value GuestTag union. Iterating the union instead
        // of the profile's array gives set semantics for duplicated stored tags.
        for (const tag of GUEST_TAG_VALUES) {
            if (tags.includes(tag)) {
                tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
            }
        }
    }

    return {
        topGuests: buildTopGuests(guestCounts, guestsById, total),
        guestTagMix: buildTagMix(tagCounts, total),
        guestFrequency: buildFrequency(guestCounts, guestsById),
    };
}
