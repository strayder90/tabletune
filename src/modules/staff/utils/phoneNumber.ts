const PHONE_PATTERN = /^\+?[\d\s()-]+$/;
const MIN_PHONE_DIGITS = 7;
const MAX_PHONE_DIGITS = 15;

/**
 * Contact numbers are stored, never enforced. Blank, whitespace-only and
 * malformed input becomes `null`; plausible values keep their trimmed notation.
 */
export function normalizePhoneNumber(value: string): string | null {
    const phone = value.trim();

    if (!phone || !PHONE_PATTERN.test(phone)) {
        return null;
    }

    const digitCount = phone.replace(/\D/g, '').length;

    return digitCount >= MIN_PHONE_DIGITS && digitCount <= MAX_PHONE_DIGITS ? phone : null;
}
