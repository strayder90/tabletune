import {resolveVenueTimeZone} from '@/utils/venue-time';

// Used on runtimes without Intl.supportedValuesOf.
const FALLBACK_ZONES = [
    'UTC', 'Europe/Amsterdam', 'Europe/Athens', 'Europe/Belgrade', 'Europe/Berlin',
    'Europe/Brussels', 'Europe/Bucharest', 'Europe/Budapest', 'Europe/Copenhagen',
    'Europe/Dublin', 'Europe/Helsinki', 'Europe/Istanbul', 'Europe/Lisbon', 'Europe/London',
    'Europe/Madrid', 'Europe/Oslo', 'Europe/Paris', 'Europe/Prague', 'Europe/Rome',
    'Europe/Sarajevo', 'Europe/Skopje', 'Europe/Sofia', 'Europe/Stockholm', 'Europe/Vienna',
    'Europe/Warsaw', 'Europe/Zagreb', 'Europe/Zurich',
    'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles',
    'America/Phoenix', 'America/Anchorage', 'America/Adak', 'America/Detroit',
    'America/Indiana/Indianapolis', 'America/Toronto', 'America/Mexico_City', 'America/Sao_Paulo',
];

const SEARCH_NAMES: Record<string, string> = {
    'Europe/Belgrade': 'Serbia',
    'Europe/Athens': 'Greece',
    'America/New_York': 'Eastern',
    'America/Chicago': 'Central',
    'America/Denver': 'Mountain',
    'America/Los_Angeles': 'Pacific',
    'America/Phoenix': 'Arizona',
    'America/Anchorage': 'Alaska',
    'America/Adak': 'Alaska',
    'America/Detroit': 'Michigan',
    'America/Indiana/Indianapolis': 'Indiana',
};

const US_ZONES = new Set([
    'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles',
    'America/Phoenix', 'America/Anchorage', 'America/Adak', 'America/Detroit',
    'America/Boise', 'America/Menominee', 'America/Metlakatla', 'America/Nome',
    'America/Sitka', 'America/Yakutat', 'America/Juneau',
]);

const EXCLUDED_REGIONS = /^(Asia|India|Indian|Pacific|Atlantic|Australia|Africa|Antarctica|Arctic)\//i;
const selectableZones = new Map<string, boolean>();

/** Check aliases too, so an excluded region cannot be offered under another name. */
export function isSelectableVenueTimeZone(zone: string): boolean {
    if (EXCLUDED_REGIONS.test(zone)) return false;

    const cached = selectableZones.get(zone);

    if (cached !== undefined) return cached;

    try {
        const canonical = new Intl.DateTimeFormat('en', {timeZone: zone}).resolvedOptions().timeZone;
        const selectable = !EXCLUDED_REGIONS.test(canonical);

        selectableZones.set(zone, selectable);

        return selectable;
    } catch {
        selectableZones.set(zone, false);

        return false;
    }
}

/** Prefer the device zone for new venues when it is available in the picker. */
export function getDefaultVenueTimeZone(): string {
    const zone = resolveVenueTimeZone().timeZone;

    return isSelectableVenueTimeZone(zone) ? zone : 'UTC';
}

function isUsZone(zone: string): boolean {
    return US_ZONES.has(zone) || zone.startsWith('America/Indiana/') ||
        zone.startsWith('America/Kentucky/') || zone.startsWith('America/North_Dakota/') || zone.startsWith('US/');
}

export function isValidZone(zone: string): boolean {
    return !resolveVenueTimeZone(zone).isFallback;
}

/** Keep the saved value for Autocomplete matching, even if it is no longer offered. */
export function getVenueTimeZoneOptions(current?: string): string[] {
    let zones: string[];

    try {
        zones = Intl.supportedValuesOf('timeZone');
    } catch {
        zones = FALLBACK_ZONES.filter(isValidZone);
    }

    return [...new Set([...zones.filter(isSelectableVenueTimeZone), 'UTC',
        ...(current && isValidZone(current) ? [current] : [])])].sort();
}

export function venueTimeZoneSearchText(zone: string): string {
    return `${zone} ${zone.replaceAll('_', ' ')} ${SEARCH_NAMES[zone] ?? ''} ${isUsZone(zone) ? 'USA United States' : ''}`;
}

/** Match complete country names separately so a country search cannot match a city substring. */
export function filterVenueTimeZones(zones: string[], input: string): string[] {
    const query = input.trim().toLowerCase();
    const selectable = zones.filter(isSelectableVenueTimeZone);

    if (['us', 'usa', 'united states', 'united states of america'].includes(query)) return selectable.filter(isUsZone);

    if (query === 'serbia') return selectable.filter((zone) => zone === 'Europe/Belgrade');

    if (query === 'greece') return selectable.filter((zone) => zone === 'Europe/Athens');

    return selectable.filter((zone) => venueTimeZoneSearchText(zone).toLowerCase().includes(query));
}
