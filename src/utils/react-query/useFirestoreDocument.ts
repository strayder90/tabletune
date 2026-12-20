import {useQuery} from '@tanstack/react-query';
import {doc, getDoc} from 'firebase/firestore';
import type {DocumentReference, DocumentData} from 'firebase/firestore';

import {db} from '@/firebase/firebase';

/**
 * EXAMPLE REFERENCE HOOK: Single Firestore document query.
 *
 * Pattern:
 *   Component → Custom Hook → useQuery → Firestore
 *
 * Usage:
 *   const {data: snapshot, isPending, isError, error} = useVenue('someVenueId');
 *   if (isPending) return <Loading />;
 *   if (!snapshot?.exists()) return <NotFound />;
 *   const venue = snapshot.data();
 *
 * @param venueId - The Firestore document ID
 */
export function useVenue(venueId: string) {
    const venueRef: DocumentReference<DocumentData> = doc(db, 'venues', venueId);

    return useQuery({
        queryKey: ['venues', venueId],
        queryFn: () => getDoc(venueRef),
        staleTime: 5 * 60 * 1000, // 5 min cache
    });
}
