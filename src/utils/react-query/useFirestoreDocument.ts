import {useDocumentQuery} from '@tanstack-query-firebase/react/firestore';
import {doc} from 'firebase/firestore';
import type {DocumentReference, DocumentData} from 'firebase/firestore';

import {db} from '@/firebase/firebase';

/**
 * EXAMPLE REFERENCE HOOK: Single Firestore document query.
 *
 * Pattern:
 *   Component → Custom Hook → useDocumentQuery → Firestore
 *
 * Usage:
 *   const {data: snapshot, isPending, isError, error} = useClub('someClubId');
 *   if (isPending) return <Loading />;
 *   if (!snapshot?.exists()) return <NotFound />;
 *   const club = snapshot.data();
 *
 * @param clubId - The Firestore document ID
 */
export function useClub(clubId: string) {
    const clubRef: DocumentReference<DocumentData> = doc(db, 'clubs', clubId);

    return useDocumentQuery(clubRef, {
        queryKey: ['clubs', clubId],
        staleTime: 5 * 60 * 1000, // 5 min cache
    });
}
