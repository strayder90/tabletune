import dayjs from 'dayjs';
import {z} from 'zod';

const MAX_NOTE_LENGTH = 200;
const EARLIEST_YEAR = 2020;

export function parseAmount(amount: string): number {
    return Number(amount.replace(',', '.'));
}

/** Amount and months stay a text while the form is open. */
export const recordPaymentSchema = z.object({
    amount: z.string().trim().refine(
        (amount) => /^\d{1,6}([.,]\d{1,2})?$/.test(amount) && parseAmount(amount) > 0, 'Enter an amount, for example 49 or 49.50'
    ),
    months: z.enum(['1', '12']),
    paidAt: z.string()
        .refine((paidAt) => dayjs(paidAt).isValid() && dayjs(paidAt).year() >= EARLIEST_YEAR, 'Enter the date and time')
        .refine((paidAt) => !dayjs(paidAt).isAfter(dayjs()), 'This is in the future'),
    note: z.string().trim().max(MAX_NOTE_LENGTH, `Use at most ${MAX_NOTE_LENGTH} characters`),
});

export type RecordPaymentFormValues = z.infer<typeof recordPaymentSchema>;
