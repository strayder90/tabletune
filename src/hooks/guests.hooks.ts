import {useMemo} from 'react';
import {keepPreviousData, useQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import type {QueryClient, UseQueryResult, UseMutationResult} from '@tanstack/react-query';

import * as guestService from '@/services/guests';
import {FirestoreServiceError} from '@/services/errors';
import type {BookingGuest, GuestName, GuestProfile, CreateGuestProfileInput, UpdateGuestProfileInput} from '@/types/firestore';
import {guestKeys} from '@/hooks/queryKeys';

/** A guest somebody else changed shows after this time at the latest. */
const GUEST_FRESH_MS = 5 * 60_000;

/** What a booking tells about its guest. */
interface Booked {
    guestId?: string | null;
    guestName?: GuestName;
    updatedAt?: string | null;
}

const NO_BOOKINGS: readonly Booked[] = [];

interface GuestChange {
    guestId: string;
    data: UpdateGuestProfileInput;
    /** The booking this form saves itself. */
    editedBookingId?: string;
    /** The guest as the form showed them, so that what a colleague entered meanwhile is not lost. */
    seen?: GuestProfile;
}

/** The changed guest and every list are read again; the other loaded guests stay as they are. */
function invalidateGuest(client: QueryClient, guestId: string): void {
    void client.invalidateQueries({queryKey: guestKeys.detail(guestId)});
    void client.invalidateQueries({queryKey: guestKeys.lists});
}

/**
 * Fetches a single guest profile by ID.
 *
 * Returns `null` when the document does not exist.
 * Disabled when `guestId` is `undefined` or `null`.
 */
export function useGuest(guestId: string | undefined | null): UseQueryResult<GuestProfile | null, FirestoreServiceError> {
    return useQuery<GuestProfile | null, FirestoreServiceError>({
        queryKey: guestKeys.detail(guestId!),
        queryFn: () => guestService.getGuest(guestId!),
        enabled: !!guestId,
    });
}


/**
 * The profiles of the guests of the given bookings, with phone and email. A read for each guest: only for a few bookings, or
 * when somebody asks for it. Lists take the names from `useBookingGuests`.
 *
 * Each guest is kept on its own, so a new booking reads one guest instead of the whole evening again. Until that read is
 * done the guests from before stay available.
 */
export function useGuestProfiles(
    orgId: string | undefined | null,
    bookings: readonly Booked[] | undefined
): UseQueryResult<GuestProfile[], FirestoreServiceError> {
    const client = useQueryClient();
    const ids = [...new Set((bookings ?? []).map(({guestId}) => guestId))].filter((id): id is string => Boolean(id)).sort();

    return useQuery<GuestProfile[], FirestoreServiceError>({
        queryKey: guestKeys.byIds(orgId!, ids),
        queryFn: async () => {
            const known = new Map<string, GuestProfile>();

            for (const id of ids) {
                const state = client.getQueryState<GuestProfile | null>(guestKeys.detail(id));

                if (state?.data && !state.isInvalidated && Date.now() - state.dataUpdatedAt < GUEST_FRESH_MS) known.set(id, state.data);
            }

            const read = await guestService.getGuestsByIds(orgId!, ids.filter((id) => !known.has(id)));

            for (const guest of read) client.setQueryData(guestKeys.detail(guest.id), guest);

            return [...known.values(), ...read];
        },
        enabled: !!orgId && ids.length > 0,
        placeholderData: keepPreviousData,
    });
}

interface BookingGuestsResult {
    /** Missing until at least one name is known. */
    data: BookingGuest[] | undefined;
    /** The rest is only about bookings without a name of their own. */
    isLoading: boolean;
    isError: boolean;
    error: FirestoreServiceError | null;
    refetch: () => Promise<unknown>;
}

/**
 * Who the given bookings are for. The names stand on the bookings themselves; only for older ones, from before that, the
 * profiles are read. `others` is a second list, so that a page can join two without a new array each time it is drawn.
 */
export function useBookingGuests(
    orgId: string | undefined | null,
    bookings: readonly Booked[] = NO_BOOKINGS,
    others: readonly Booked[] = NO_BOOKINGS
): BookingGuestsResult {
    const unnamed = useMemo(() => {
        const all = [...bookings, ...others];
        const named = new Set(all.filter(({guestName}) => guestName).map(({guestId}) => guestId));

        return all.filter(({guestId}) => !named.has(guestId));
    }, [bookings, others]);
    const {data: profiles, isLoading, isError, error, refetch} = useGuestProfiles(orgId, unnamed);
    const data = useMemo(() => {
        const guests = new Map<string, BookingGuest>(unnamed.length ? profiles?.map((guest) => [guest.id, guest]) : []);

        const changedAt = new Map<string, string>();

        // Two bookings can name one guest differently for a moment after a change: the one saved last is right.
        for (const {guestId, guestName, updatedAt} of [...bookings, ...others]) {
            if (!guestId || !guestName || (updatedAt ?? '') < (changedAt.get(guestId) ?? '')) continue;

            changedAt.set(guestId, updatedAt ?? '');
            guests.set(guestId, {id: guestId, ...guestName});
        }

        return guests.size ? [...guests.values()] : undefined;
    }, [bookings, others, unnamed, profiles]);

    return {data: orgId ? data : undefined, isLoading, isError, error, refetch};
}

/**
 * Finds a guest profile by phone number within an organization.
 *
 * Returns `null` when no guest with that phone number exists in the organization.
 * Disabled when `orgId` or `phoneNumber` is absent/blank.
 */
export function useGuestByPhone(
    orgId: string | undefined | null,
    phoneNumber: string | undefined | null
): UseQueryResult<GuestProfile | null, FirestoreServiceError> {
    return useQuery<GuestProfile | null, FirestoreServiceError>({
        queryKey: guestKeys.byOrganizationWithPhone(orgId!, phoneNumber!),
        queryFn: () => guestService.getGuestByPhone(orgId!, phoneNumber!),
        enabled: !!orgId && !!phoneNumber?.trim(),
    });
}

/**
 * Creates a new guest profile with auto-generated Firestore ID.
 *
 * Returns the newly created guest profile document ID.
 */
export function useCreateGuest(): UseMutationResult<string, FirestoreServiceError, CreateGuestProfileInput> {
    const queryClient = useQueryClient();

    return useMutation<string, FirestoreServiceError, CreateGuestProfileInput>({
        mutationFn: (data: CreateGuestProfileInput) => guestService.createGuest(data),
        onSuccess: (guestId) => invalidateGuest(queryClient, guestId),
    });
}

/**
 * Finds an existing guest by phone or creates a new one.
 *
 * Phone-based dedup (ADR-012). Returns the guest ID from either
 * the existing match or the newly created document.
 */
export function useFindOrCreateGuest(): UseMutationResult<string, FirestoreServiceError, CreateGuestProfileInput> {
    const queryClient = useQueryClient();

    return useMutation<string, FirestoreServiceError, CreateGuestProfileInput>({
        mutationFn: (data: CreateGuestProfileInput) => guestService.findOrCreateGuest(data),
        onSuccess: (guestId) => invalidateGuest(queryClient, guestId),
    });
}

/** Updates an existing guest profile with partial data. */
export function useUpdateGuest(): UseMutationResult<void, FirestoreServiceError, GuestChange> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, GuestChange>({
        mutationFn: ({guestId, data, editedBookingId, seen}) => seen
            ? guestService.updateGuest(guestId, data, editedBookingId, seen)
            : guestService.updateGuest(guestId, data, editedBookingId),
        onSuccess: (_data, {guestId}) => invalidateGuest(queryClient, guestId),
    });
}

/** Deletes a guest profile by ID. */
export function useDeleteGuest(): UseMutationResult<void, FirestoreServiceError, string> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, string>({
        mutationFn: (guestId: string) => guestService.deleteGuest(guestId),
        onSuccess: (_data, guestId) => invalidateGuest(queryClient, guestId),
    });
}
