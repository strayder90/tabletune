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
        status: values.status || 'draft',
        category: values.category?.trim() || undefined,
        capacity,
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

    const result: Record<string, unknown> = {
        name: values.name.trim(),
        description: values.description?.trim() ?? '',
        startDate: combinedStart,
        status: values.status || 'draft',
        category: values.category?.trim() || null,
        coverImageUrl: values.coverImageUrl?.trim() || null,
        floorMapSnapshotId: values.floorMapId?.trim() || null,
    };

    if (capacity !== undefined) {
        result.capacity = capacity;
    }

    // Firestore updateDoc rejects undefined values — strip them
    return Object.fromEntries(
        Object.entries(result).filter(([_, v]) => v !== undefined)
    ) as unknown as UpdateEventInput;
}
