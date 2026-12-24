/**
 * Formats a date string to "MMM DD, YYYY" (e.g. "Jun 26, 2026").
 * Returns "—" for null/undefined/invalid dates.
 */
export function formatDate(dateStr: string | null | undefined): string {
    if (!dateStr) return '—';

    try {
        const date = new Date(dateStr);

        if (isNaN(date.getTime())) return dateStr;

        const months = [
            'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
            'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
        ];

        return `${months[date.getMonth()]} ${String(date.getDate()).padStart(2, '0')}, ${date.getFullYear()}`;
    } catch {
        return dateStr;
    }
}

/**
 * Validates a hex color string.
 * Accepts: #RGB, #RRGGBB, #RRGGBBAA, #RGBA.
 * Returns false for null, empty, or invalid strings.
 */
export function isValidHexColor(color: string | null | undefined): boolean {
    if (!color) {
        return false;
    }

    return /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{4}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/.test(color);
}

const MAX_NAME_LENGTH = 100;

/**
 * Names a duplicated floor map: "Terrace" → "Terrace copy", then "Terrace copy 2".
 */
export function copyName(name: string, existing: string[]): string {
    const taken = new Set(existing.map((item) => item.trim().toLowerCase()));

    for (let number = 1; ; number++) {
        const suffix = number === 1 ? ' copy' : ` copy ${number}`;
        const candidate = name.trim().slice(0, MAX_NAME_LENGTH - suffix.length) + suffix;

        if (!taken.has(candidate.toLowerCase())) return candidate;
    }
}
