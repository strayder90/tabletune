import type {MobileSection} from '@modules/dashboard/types';

/** The tab of the bottom bar that an address belongs to, or `null` when it has none, like the restaurant floor. */
export function getMobileSection(pathname: string): Exclude<MobileSection, 'menu'> | null {
    const isWithin = (path: string) => pathname === path || pathname.startsWith(`${path}/`);

    if (isWithin('/dashboard')) return 'overview';

    if (isWithin('/operations/events')) return 'events';

    return isWithin('/operations/reservations') && !isWithin('/operations/reservations/floor') ? 'reservations' : null;
}
