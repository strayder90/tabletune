import {doc, setDoc} from 'firebase/firestore';
import {useMutation, useQueryClient} from '@tanstack/react-query';
import type {DocumentReference, DocumentData, FirestoreError, WithFieldValue} from 'firebase/firestore';

import {db} from '@/firebase/firebase';

/**
 * EXAMPLE REFERENCE HOOK: Firestore document mutation with cache invalidation.
 *
 * Pattern:
 *   Component → Custom Hook → useMutation → Firestore
 *                              → onSuccess: invalidateQueries
 *
 * Usage:
 *   const {mutate, isPending} = useUpdateVenueProfile();
 *   mutate({name: 'New Name', address: '123 Main St'});
 */
export function useUpdateVenueProfile(venueId: string) {
    const queryClient = useQueryClient();
    const venueRef: DocumentReference<DocumentData> = doc(db, 'venues', venueId);

    return useMutation<void, FirestoreError, WithFieldValue<DocumentData>>({
        mutationFn: (data) => setDoc(venueRef, data, {merge: true}),
        onSuccess: () => {
            // Invalidate all venue queries so they refetch with new data
            queryClient.invalidateQueries({queryKey: ['venues']});
        },
        onError: () => {
            // Handle error in calling component (replace this with real error handling)
        },
    });
}
