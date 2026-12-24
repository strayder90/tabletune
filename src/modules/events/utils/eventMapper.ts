import type {Event, CreateEventInput, UpdateEventInput} from '@/types/firestore';
import type {EventFormValues} from '@modules/events/validation/eventFormSchema';
import {formatVenueTime, getEventWindow, type VenueHours} from '@/utils/operations';
import {addLocalDays} from '@/utils/venue-time';

/** An end at or before the start belongs to the next morning. */
function eventTimes({startDate, startTime, endTime}: EventFormValues): {startDate: string; endDate: string} {
    const start = startTime || '20:00';
    const endDay = endTime > start ? startDate : addLocalDays(startDate, 1);

    return {
        startDate: `${startDate}T${start}:00`,
        // `23:59:00` marks older events without an end time (see `getEventWindow`).
        endDate: `${endDay}T${endTime}:${endTime === '23:59' ? '59' : '00'}`,
    };
}

/**
 * Convert Firestore Event to form values for editing.
 * Default values for fields that may not exist in old documents.
 */
export function eventToFormValues(event: Event, venue: VenueHours): EventFormValues {
    // Split startDate ISO string into date + time components
    const startDateTime = event.startDate ? event.startDate.split('T') : ['', ''];
    const window = getEventWindow(event, venue);

    return {
        name: event.name,
        entryPrice: String(event.entryPrice ?? 0),
        description: event.description || '',
        startDate: startDateTime[0] || '',
        startTime: startDateTime[1]?.slice(0, 5) || '20:00',
        endTime: window ? formatVenueTime(window.end, venue) : '',
        status: event.status || 'draft',
        category: event.category || '',
        coverImageUrl: event.coverImageUrl || '',
        floorMapId: event.floorMapSnapshotId ?? '',
    };
}

/**
 * Convert form values to CreateEventInput for Firestore.
 * Combines date + time into ISO strings.
 */
export function formValuesToCreate(values: EventFormValues, organizationId: string, venueId: string): CreateEventInput {
    return {
        organizationId,
        venueId,
        name: values.name.trim(),
        entryPrice: Number(values.entryPrice),
        description: values.description?.trim() || undefined,
        ...eventTimes(values),
        status: values.status || 'draft',
        category: values.category?.trim() || undefined,
        coverImageUrl: values.coverImageUrl?.trim() || undefined,
        floorMapSnapshotId: values.floorMapId || undefined,
    };
}

/**
 * Convert form values to UpdateEventInput for Firestore.
 *
 * Firestore `updateDoc` rejects `undefined` field values.
 * Empty strings are kept as-is (valid Firestore value).
 * Empty `coverImageUrl` becomes `null` to delete the field.
 * Omitted fields (key not present) are left unchanged in Firestore.
 */
export function formValuesToUpdate(values: EventFormValues): UpdateEventInput {
    const result: Record<string, unknown> = {
        name: values.name.trim(),
        entryPrice: Number(values.entryPrice),
        description: values.description?.trim() ?? '',
        ...eventTimes(values),
        status: values.status || 'draft',
        category: values.category?.trim() || null,
        coverImageUrl: values.coverImageUrl?.trim() || null,
        floorMapSnapshotId: values.floorMapId?.trim() || null,
    };

    // Firestore updateDoc rejects undefined values — strip them
    return Object.fromEntries(
        Object.entries(result).filter(([_, v]) => v !== undefined)
    ) as unknown as UpdateEventInput;
}
