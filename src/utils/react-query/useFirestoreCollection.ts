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
 *   const {data: snapshots, isPending} = useActiveClubs();
 *   const clubs = snapshots?.docs.map(doc => ({id: doc.id, ...doc.data()})) ?? [];
 *
 * @param activeOnly - Filter by active status
 */
export function useActiveClubs(activeOnly: boolean = true) {
    const clubsRef: CollectionReference<DocumentData> = collection(db, 'clubs');

    const clubsQuery: Query<DocumentData> = activeOnly
        ? query(clubsRef, where('active', '==', true))
        : clubsRef;

    return useCollectionQuery(clubsQuery, {
        queryKey: ['clubs', 'active', activeOnly],
    });
}
