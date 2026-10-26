import {z} from 'zod';

import type {CurrencyValue, DateFormatValue, TimezoneValue} from '@/types/firestore';
import {
    CURRENCY_OPTIONS,
    DATE_FORMAT_OPTIONS,
    TIMEZONE_OPTIONS,
} from '@modules/settings/constants/preferencesOptions';

// Value lists derived from the option arrays themselves, so the schema can
// never accept a value the select does not offer (or reject one it does).
const TIMEZONE_VALUES: TimezoneValue[] = TIMEZONE_OPTIONS.map((option) => option.value);
const CURRENCY_VALUES: CurrencyValue[] = CURRENCY_OPTIONS.map((option) => option.value);
const DATE_FORMAT_VALUES: DateFormatValue[] = DATE_FORMAT_OPTIONS.map((option) => option.value);

/**
 * General/Preferences form schema (General surface).
 *
 * Every field is an allow-list enum: an unknown value is rejected rather than
 * silently persisted (see `docs/settingsProgress.md` §5 "Validation"). The
 * language control is intentionally absent — i18n is deferred, not faked.
 */
export const generalPreferencesSchema = z.object({
    timezone: z.enum(TIMEZONE_VALUES),
    currency: z.enum(CURRENCY_VALUES),
    dateFormat: z.enum(DATE_FORMAT_VALUES),
});

export type GeneralPreferencesFormValues = z.infer<typeof generalPreferencesSchema>;
