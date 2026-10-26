import type {CurrencyValue, DateFormatValue, TimezoneValue, UserPreferences} from '@/types/firestore';
import type {PreferenceOption} from '@modules/settings/types';

/**
 * Timezone allow-list for the General/Preferences surface. Every member of
 * `TimezoneValue` appears exactly once (the option list is the single source of
 * truth for the select and for `resolveUserPreferences`' membership check).
 *
 * Labels stay short — a zone abbreviation hint only, no city duplicates.
 */
export const TIMEZONE_OPTIONS: readonly PreferenceOption<TimezoneValue>[] = [
    {value: 'UTC', label: 'UTC'},
    {value: 'America/New_York', label: 'New York (EST/EDT)'},
    {value: 'America/Chicago', label: 'Chicago (CST/CDT)'},
    {value: 'America/Denver', label: 'Denver (MST/MDT)'},
    {value: 'America/Los_Angeles', label: 'Los Angeles (PST/PDT)'},
    {value: 'America/Sao_Paulo', label: 'São Paulo (BRT)'},
    {value: 'Europe/London', label: 'London (GMT/BST)'},
    {value: 'Europe/Paris', label: 'Paris (CET/CEST)'},
    {value: 'Europe/Berlin', label: 'Berlin (CET/CEST)'},
    {value: 'Europe/Madrid', label: 'Madrid (CET/CEST)'},
    {value: 'Africa/Cairo', label: 'Cairo (EET)'},
    {value: 'Asia/Dubai', label: 'Dubai (GST)'},
    {value: 'Asia/Karachi', label: 'Karachi (PKT)'},
    {value: 'Asia/Kolkata', label: 'Kolkata (IST)'},
    {value: 'Asia/Bangkok', label: 'Bangkok (ICT)'},
    {value: 'Asia/Singapore', label: 'Singapore (SGT)'},
    {value: 'Asia/Tokyo', label: 'Tokyo (JST)'},
    {value: 'Australia/Sydney', label: 'Sydney (AEST/AEDT)'},
];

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
 * recognised allow-list value**. `dateFormat` matches the format the app
 * already hardcodes (`src/utils/date-utils.ts`), currency matches existing
 * test data, and `UTC` is the timezone default (the app applies none of them
 * globally yet — see `docs/settingsProgress.md` §6).
 */
export const DEFAULT_USER_PREFERENCES: Required<UserPreferences> = {
    timezone: 'UTC',
    currency: 'USD',
    dateFormat: 'MMM D, YYYY',
};
