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
 *   const {mutate, isPending} = useUpdateClubProfile();
 *   mutate({name: 'New Name', address: '123 Main St'});
 */
export function useUpdateClubProfile(clubId: string) {
    const queryClient = useQueryClient();
    const clubRef: DocumentReference<DocumentData> = doc(db, 'clubs', clubId);

    return useSetDocumentMutation(clubRef, {
        onSuccess: () => {
            // Invalidate all club queries so they refetch with new data
            queryClient.invalidateQueries({queryKey: ['clubs']});
        },
        onError: (error: Error) => {
            // eslint-disable-next-line no-console
            console.error('Failed to update club:', error.message);
        },
    });
}
