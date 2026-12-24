import {useQuery} from '@tanstack/react-query';
import {collection, query, where} from 'firebase/firestore';
import type {CollectionReference, DocumentData, Query} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {getDocs} from '@/services/timedReads';

/**
 * EXAMPLE REFERENCE HOOK: Firestore collection query with filters.
 *
 * Pattern:
 *   Component → Custom Hook → useQuery → Firestore
 *
 * Usage:
 *   const {data: snapshots, isPending} = useActiveVenues();
 *   const venues = snapshots?.docs.map(doc => ({id: doc.id, ...doc.data()})) ?? [];
 *
 * @param activeOnly - Filter by active status
 */
export function useActiveVenues(activeOnly: boolean = true) {
    const venuesRef: CollectionReference<DocumentData> = collection(db, 'venues');

    const venuesQuery: Query<DocumentData> = activeOnly
        ? query(venuesRef, where('active', '==', true))
        : venuesRef;

    return useQuery({
        queryKey: ['venues', 'active', activeOnly],
        queryFn: () => getDocs(venuesQuery),
    });
}
