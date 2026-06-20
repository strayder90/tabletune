import {useSetDocumentMutation} from '@tanstack-query-firebase/react/firestore';
import {doc} from 'firebase/firestore';
import {useQueryClient} from '@tanstack/react-query';
import type {DocumentReference, DocumentData} from 'firebase/firestore';

import {db} from '@/firebase/firebase';

/**
 * EXAMPLE REFERENCE HOOK: Firestore document mutation with cache invalidation.
 *
 * Pattern:
 *   Component → Custom Hook → useSetDocumentMutation → Firestore
 *                              → onSuccess: invalidateQueries
 *
 * Usage:
 *   const {mutate, isPending} = useUpdateVenueProfile();
 *   mutate({name: 'New Name', address: '123 Main St'});
 */
export function useUpdateVenueProfile(venueId: string) {
    const queryClient = useQueryClient();
    const venueRef: DocumentReference<DocumentData> = doc(db, 'venues', venueId);

    return useSetDocumentMutation(venueRef, {
        onSuccess: () => {
            // Invalidate all venue queries so they refetch with new data
            queryClient.invalidateQueries({queryKey: ['venues']});
        },
        onError: (error: Error) => {
            // eslint-disable-next-line no-console
            console.error('Failed to update venue:', error.message);
        },
    });
}
