import type {CurrencyValue, DateFormatValue, UserPreferences} from '@/types/firestore';
import type {PreferenceOption} from '@modules/settings/types';

/** Currency allow-list for the General/Preferences surface (ISO-4217 codes). */
export const CURRENCY_OPTIONS: readonly PreferenceOption<CurrencyValue>[] = [
    {value: 'USD', label: 'USD — US Dollar'},
    {value: 'EUR', label: 'EUR — Euro'},
    {value: 'GBP', label: 'GBP — British Pound'},
    {value: 'AED', label: 'AED — UAE Dirham'},
    {value: 'CAD', label: 'CAD — Canadian Dollar'},
    {value: 'AUD', label: 'AUD — Australian Dollar'},
    {value: 'BRL', label: 'BRL — Brazilian Real'},
    {value: 'INR', label: 'INR — Indian Rupee'},
    {value: 'JPY', label: 'JPY — Japanese Yen'},
    {value: 'SAR', label: 'SAR — Saudi Riyal'},
];

/**
 * Date-format allow-list for the General/Preferences surface. Each label
 * carries a fixed January sample date so the pattern is unambiguous — the MVP
 * stores the pattern only and applies nothing globally yet.
 */
export const DATE_FORMAT_OPTIONS: readonly PreferenceOption<DateFormatValue>[] = [
    {value: 'MMM D, YYYY', label: 'MMM D, YYYY (Jan 5, 2026)'},
    {value: 'D MMM YYYY', label: 'D MMM YYYY (5 Jan 2026)'},
    {value: 'DD/MM/YYYY', label: 'DD/MM/YYYY (05/01/2026)'},
    {value: 'MM/DD/YYYY', label: 'MM/DD/YYYY (01/05/2026)'},
    {value: 'YYYY-MM-DD', label: 'YYYY-MM-DD (2026-01-05)'},
];

/**
 * Fallback preferences — used when a stored preference is absent **or is not a
 * recognised allow-list value** — and what Reset on the General page selects.
 * The app applies none of them globally yet: dates still use the format
 * hardcoded in `src/utils/date-utils.ts`.
 */
export const DEFAULT_USER_PREFERENCES: Required<UserPreferences> = {
    timezone: 'UTC',
    currency: 'EUR',
    dateFormat: 'DD/MM/YYYY',
};
