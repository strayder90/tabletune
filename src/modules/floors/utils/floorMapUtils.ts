import type {Timestamp} from 'firebase/firestore';

/**
 * Parses a DD/MM/YYYY string into a Date object.
 */
function parseDDMMYYYY(dateStr: string): Date {
    const [day, month, year] = dateStr.split('/').map(Number);

    return new Date(year, month - 1, day);
}

/**
 * Converts a Date, Firestore Timestamp, or DD/MM/YYYY string to a relative time string.
 *
 * - <30s → "just now"
 * - <60m → "Xm ago"
 * - <24h → "Xh ago"
 * - <7d  → "Xd ago"
 * - <30d → "Xw ago"
 * - ≥30d → "MMM DD, YYYY"
 */
export function timeAgo(date: Date | Timestamp | string | null | undefined): string {
    if (!date) {
        return '';
    }

    let dateObj: Date;

    if (typeof date === 'string') {
        // Parse DD/MM/YYYY string
        dateObj = parseDDMMYYYY(date);
    } else if ('toDate' in date) {
        dateObj = date.toDate();
    } else {
        dateObj = date;
    }

    const now = Date.now();
    const diffMs = now - dateObj.getTime();
    const diffSeconds = Math.floor(diffMs / 1000);

    if (diffSeconds < 30) {
        return 'just now';
    }

    const diffMinutes = Math.floor(diffSeconds / 60);

    if (diffMinutes < 60) {
        return `${diffMinutes}m ago`;
    }

    const diffHours = Math.floor(diffMinutes / 60);

    if (diffHours < 24) {
        return `${diffHours}h ago`;
    }

    const diffDays = Math.floor(diffHours / 24);

    if (diffDays < 7) {
        return `${diffDays}d ago`;
    }

    const diffWeeks = Math.floor(diffDays / 7);

    if (diffWeeks < 4) {
        return `${diffWeeks}w ago`;
    }

    // Older — format as absolute date
    const months = [
        'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];

    return `${months[dateObj.getMonth()]} ${String(dateObj.getDate()).padStart(2, '0')}, ${dateObj.getFullYear()}`;
}

/**
 * Formats canvas dimensions: (1200, 800) → "1200×800".
 * Returns "—" if either dimension is zero.
 */
export function formatDimensions(width: number, height: number): string {
    if (!width || !height) {
        return '—';
    }

    return `${width}×${height}`;
}

/**
 * Formats grid step: (24) → "24px".
 * Returns "—" if step is zero.
 */
export function formatGridStep(step: number): string {
    if (!step) {
        return '—';
    }

    return `${step}px`;
}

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
 * Formats an ISO date string to "DD/MM/YYYY HH:mm" (e.g. "26/06/2026 20:00").
 * Returns "—" for null/undefined/invalid dates.
 */
export function formatDateTime(dateStr: string | null | undefined): string {
    if (!dateStr) return '—';

    try {
        const date = new Date(dateStr);

        if (isNaN(date.getTime())) return dateStr;

        const day = String(date.getDate()).padStart(2, '0');
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const year = date.getFullYear();
        const hours = String(date.getHours()).padStart(2, '0');
        const minutes = String(date.getMinutes()).padStart(2, '0');

        return `${day}/${month}/${year} ${hours}:${minutes}`;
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
