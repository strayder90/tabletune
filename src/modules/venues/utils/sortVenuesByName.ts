import type {Venue} from '@/types/firestore';

/** Venues from A to Z, ignoring case, in the order of the user's language. */
export function sortVenuesByName(venues: Venue[] | undefined): Venue[] {
    return [...(venues ?? [])].sort((a, b) => a.name.localeCompare(b.name, undefined, {sensitivity: 'base'}));
}
