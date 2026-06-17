/**
 * Venue configuration — sourced from Vite environment variables.
 *
 * Set VITE_VENUE_ID in your .env file.
 * Returns empty string by default (TanStack Query hooks disable themselves
 * when IDs are falsy, showing loading/empty states instead of errors).
 */

export function getVenueId(): string {
    return import.meta.env?.VITE_VENUE_ID ?? '';
}
