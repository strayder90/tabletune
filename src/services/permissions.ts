import {collection, doc, serverTimestamp, setDoc} from 'firebase/firestore';
import type {DocumentReference} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {readFormattedDocument} from '@/services/formattedReads';
import {getDoc, getDocs} from '@/services/timedReads';
import {mapToFirestoreServiceError} from '@/services/errors';
import {formatDocumentDates} from '@/utils/date-utils';
import type {Permission, PermissionDefinition} from '@/types/firestore';

const COLLECTION_NAME = 'permissions' as const;

function permissionDocRef(permissionId: string): DocumentReference {
    return doc(db, COLLECTION_NAME, permissionId);
}

/**
 * Retrieves a single permission document by ID.
 *
 * Returns the permission data, or `null` if the document does not exist.
 */
export async function getPermission(permissionId: string): Promise<Permission | null> {
    return readFormattedDocument<Permission>(() => permissionDocRef(permissionId), `Failed to get permission ${permissionId}`);
}

/**
 * Retrieves all permission documents, sorted by id client-side.
 *
 * The whole collection is fetched (global catalog, ~15 docs) and sorted with
 * `localeCompare` — no `orderBy` so no composite index is required.
 */
export async function getPermissions(): Promise<Permission[]> {
    try {
        const snapshot = await getDocs(collection(db, COLLECTION_NAME));

        const permissions = snapshot.docs.map(
            (docItem) => formatDocumentDates({id: docItem.id, ...docItem.data()}) as Permission
        );

        return permissions.sort((a, b) => a.id.localeCompare(b.id));
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to get permissions');
    }
}

/**
 * Ensures the global permission catalog exists in Firestore.
 *
 * One server read covers the global catalog. Recheck missing IDs individually before creating them,
 * since another browser may have seeded them in the meantime. `createdBy` is
 * accepted for signature parity with the role seeding function but is
 * intentionally NOT persisted — permission documents are global reference
 * data and carry no ownership. Stale/legacy permission ids that were removed
 * from the catalog are NOT deleted in-app — pruning is a super_admin /
 * operator-only step handled by migration scripts (in-app deletes would be
 * denied by the rules).
 *
 * Returns the number of documents created.
 */
export async function ensurePermissions(catalog: readonly PermissionDefinition[], _createdBy: string | null = null): Promise<{created: number}> {
    let created = 0;

    try {
        if (catalog.length === 0) return {created};

        const existing = await getDocs(collection(db, COLLECTION_NAME));
        const knownIds = new Set(existing.docs.map(item => item.id));

        for (const def of catalog) {
            if (knownIds.has(def.id)) continue;

            const docRef = permissionDocRef(def.id);
            const snapshot = await getDoc(docRef);

            if (snapshot.exists()) {
                continue;
            }

            const payload: Record<string, unknown> = {
                id: def.id,
                name: def.name,
                description: def.description,
                groupId: def.groupId,
                groupLabel: def.groupLabel,
                type: def.type,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
            };

            if (def.resource !== undefined) {
                payload.resource = def.resource;
            }

            if (def.capability !== undefined) {
                payload.capability = def.capability;
            }

            if (def.actions !== undefined) {
                payload.actions = def.actions;
            }

            await setDoc(docRef, payload);
            knownIds.add(def.id);
            created += 1;
        }

        return {created};
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to ensure permissions');
    }
}
