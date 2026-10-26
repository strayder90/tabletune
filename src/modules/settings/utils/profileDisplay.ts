/** Rendered in place of an absent value — an em dash, never an empty cell. */
const EMPTY_PLACEHOLDER = '—';

/**
 * Normalises an optional profile string for display.
 *
 * Trims the value and returns the shared em-dash placeholder when it is
 * absent, blank, or whitespace-only — so a row's layout never collapses.
 */
export function displayText(value?: string | null): string {
    const trimmed: string | undefined = value?.trim();

    return trimmed ? trimmed : EMPTY_PLACEHOLDER;
}

/**
 * Renders a venue-name list as a single comma-separated line.
 *
 * Blank and whitespace-only names are dropped (the user document may reference
 * an unreadable or deleted venue), and an empty result renders the shared
 * em-dash placeholder rather than an empty string.
 */
export function displayVenueList(names: string[] | undefined): string {
    const visibleNames: string[] = (names ?? [])
        .map((name) => name.trim())
        .filter((name) => name.length > 0);

    return visibleNames.length > 0 ? visibleNames.join(', ') : EMPTY_PLACEHOLDER;
}
