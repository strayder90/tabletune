import type {Event, CreateEventInput, UpdateEventInput} from '@/types/firestore';
import type {EventFormValues} from '@modules/events/validation/eventFormSchema';

/**
 * Convert Firestore Event to form values for editing.
 * Default values for fields that may not exist in old documents.
 */
export function eventToFormValues(event: Event): EventFormValues {
    // Split startDate ISO string into date + time components
    const startDateTime = event.startDate ? event.startDate.split('T') : ['', ''];

    return {
        name: event.name,
        venueId: event.venueId,
        description: event.description || '',
        startDate: startDateTime[0] || '',
        startTime: startDateTime[1]?.slice(0, 5) || '20:00',
        capacityMin: event.capacity?.min ?? null,
        capacityMax: event.capacity?.max ?? null,
        coverImageUrl: event.coverImageUrl || '',
        floorMapId: event.floorMapSnapshotId ?? '',
    };
}

/**
 * Convert form values to CreateEventInput for Firestore.
 * Combines date + time into ISO strings.
 */
export function formValuesToCreate(values: EventFormValues, organizationId: string): CreateEventInput {
    const combinedStart = values.startTime
        ? `${values.startDate}T${values.startTime}:00`
        : `${values.startDate}T20:00:00`;

    // Single-day event: end date = same day at 23:59
    const combinedEnd = `${values.startDate}T23:59:00`;

    const capacityMin = values.capacityMin ?? undefined;
    const capacityMax = values.capacityMax ?? undefined;
    const capacity = (capacityMin !== undefined || capacityMax !== undefined)
        ? {
            ...(capacityMin !== undefined && {min: capacityMin}),
            ...(capacityMax !== undefined && {max: capacityMax}),
        }
        : undefined;

    return {
        organizationId,
        venueId: values.venueId,
        name: values.name.trim(),
        description: values.description?.trim() || undefined,
        startDate: combinedStart,
        endDate: combinedEnd,
        capacity,
        coverImageUrl: values.coverImageUrl?.trim() || undefined,
        floorMapSnapshotId: values.floorMapId || undefined,
    };
}

/**
 * Convert form values to UpdateEventInput for Firestore.
 * Only includes non-empty fields (partial update).
 */
export function formValuesToUpdate(values: EventFormValues): UpdateEventInput {
    const combinedStart = values.startTime
        ? `${values.startDate}T${values.startTime}:00`
        : `${values.startDate}T20:00:00`;

    const capacityMin = values.capacityMin ?? undefined;
    const capacityMax = values.capacityMax ?? undefined;
    const capacity = (capacityMin !== undefined || capacityMax !== undefined)
        ? {
            ...(capacityMin !== undefined && {min: capacityMin}),
            ...(capacityMax !== undefined && {max: capacityMax}),
        }
        : undefined;

    return {
        name: values.name.trim(),
        description: values.description?.trim() || undefined,
        startDate: combinedStart,
        capacity,
        coverImageUrl: values.coverImageUrl?.trim() || undefined,
    };
}
