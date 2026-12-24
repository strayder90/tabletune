import type {CurrencyValue, DateFormatValue, UserPreferences} from '@/types/firestore';
import {isValidZone} from '@/utils/venue-timezones';
import {
    CURRENCY_OPTIONS,
    DATE_FORMAT_OPTIONS,
    DEFAULT_USER_PREFERENCES,
} from '@modules/settings/constants/preferencesOptions';
import type {PreferenceOption} from '@modules/settings/types';

/**
 * Membership test over an allow-list of options.
 *
 * Typed as a `value is TValue` guard so the resolved preference keeps its
 * literal union type without a cast — and so a value that is not a member of
 * the list is rejected here rather than leaking into a select.
 */
function isKnownPreference<TValue extends string>(
    options: readonly PreferenceOption<TValue>[],
    value: unknown
): value is TValue {
    return typeof value === 'string' && options.some((option) => option.value === value);
}

/**
 * Resolves a user's stored preferences into a complete, valid set.
 *
 * Missing (`undefined` / `null` / `{}` / partial) AND unrecognised values each
 * fall back to the matching `DEFAULT_USER_PREFERENCES` entry, so an unknown stored
 * value can never reach the General/Preferences fields. A real timezone that the
 * list does not offer is kept, as on a venue.
 *
 * Total and pure: it performs no I/O, never throws, and always returns all
 * three fields, so a profile without preferences renders without a guard.
 */
export function resolveUserPreferences(
    preferences?: UserPreferences | null
): Required<UserPreferences> {
    const timezone: unknown = preferences?.timezone;
    const currency: CurrencyValue | undefined = preferences?.currency;
    const dateFormat: DateFormatValue | undefined = preferences?.dateFormat;

    return {
        timezone: typeof timezone === 'string' && isValidZone(timezone) ? timezone : DEFAULT_USER_PREFERENCES.timezone,
        currency: isKnownPreference(CURRENCY_OPTIONS, currency) ? currency : DEFAULT_USER_PREFERENCES.currency,
        dateFormat: isKnownPreference(DATE_FORMAT_OPTIONS, dateFormat)
            ? dateFormat
            : DEFAULT_USER_PREFERENCES.dateFormat,
    };
}
