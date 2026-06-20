import {useCollectionQuery} from '@tanstack-query-firebase/react/firestore';
import {collection, query, where} from 'firebase/firestore';
import type {CollectionReference, DocumentData, Query} from 'firebase/firestore';

import {db} from '@/firebase/firebase';

/**
 * EXAMPLE REFERENCE HOOK: Firestore collection query with filters.
 *
 * Pattern:
 *   Component → Custom Hook → useCollectionQuery → Firestore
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

    return useCollectionQuery(venuesQuery, {
        queryKey: ['venues', 'active', activeOnly],
    });
}
