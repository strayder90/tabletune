import {z} from 'zod';

import type {CurrencyValue, DateFormatValue} from '@/types/firestore';
import {isValidZone} from '@/utils/venue-timezones';
import {CURRENCY_OPTIONS, DATE_FORMAT_OPTIONS} from '@modules/settings/constants/preferencesOptions';

// Value lists derived from the option arrays themselves, so the schema can
// never accept a value the select does not offer (or reject one it does).
const CURRENCY_VALUES: CurrencyValue[] = CURRENCY_OPTIONS.map((option) => option.value);
const DATE_FORMAT_VALUES: DateFormatValue[] = DATE_FORMAT_OPTIONS.map((option) => option.value);

/**
 * General/Preferences form schema (General surface).
 *
 * An unknown value is rejected rather than silently persisted. Currency and date
 * format are allow-lists; a timezone only has to exist, because a saved zone that
 * the list no longer offers must stay valid. The language control is
 * intentionally absent — i18n is deferred, not faked.
 */
export const generalPreferencesSchema = z.object({
    timezone: z.string().refine((zone) => zone !== '' && isValidZone(zone), 'Choose a timezone'),
    currency: z.enum(CURRENCY_VALUES),
    dateFormat: z.enum(DATE_FORMAT_VALUES),
});

export type GeneralPreferencesFormValues = z.infer<typeof generalPreferencesSchema>;
