import {collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where} from 'firebase/firestore';
import type {DocumentReference} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {FirestoreServiceError, mapToFirestoreServiceError} from '@/services/errors';
import {formatDocumentDates} from '@/utils/date-utils';
import type {CreateRoleInput, Role, SystemRoleDefinition, UpdateRoleInput} from '@/types/firestore';

const COLLECTION_NAME = 'roles' as const;

function roleDocRef(roleId: string): DocumentReference {
    return doc(db, COLLECTION_NAME, roleId);
}

/**
 * Strips `undefined` values from an update payload so `updateDoc` never
 * receives an undefined field (Firestore would reject it).
 */
function stripUndefined<T extends Record<string, unknown>>(data: T): T {
    const result: Record<string, unknown> = {};

    for (const key of Object.keys(data)) {
        if (data[key] !== undefined) {
            result[key] = data[key];
        }
    }

    return result as T;
}

/**
 * Retrieves a single role document by ID.
 *
 * Returns the role data, or `null` if the document does not exist.
 */
export async function getRole(roleId: string): Promise<Role | null> {
    try {
        const snapshot = await getDoc(roleDocRef(roleId));

        if (!snapshot.exists()) {
            return null;
        }

        return formatDocumentDates({id: snapshot.id, ...snapshot.data()}) as Role;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get role ${roleId}`);
    }
}

/**
 * Retrieves all system roles (deterministic ids, `organizationId: null`).
 *
 * The `organizationId == null` filter is MANDATORY — the security rules gate
 * role reads on `resource.data.organizationId == null` for the system catalog,
 * so the list query must constrain it (cross-tenant isolation contract).
 * `hasPendingWrites`/type are not queried, keeping it a single-field query.
 */
export async function getSystemRoles(): Promise<Role[]> {
    try {
        const q = query(
            collection(db, COLLECTION_NAME),
            where('organizationId', '==', null)
        );
        const snapshot = await getDocs(q);

        return snapshot.docs.map((docItem) => formatDocumentDates({id: docItem.id, ...docItem.data()}) as Role);
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to get system roles');
    }
}

/**
 * Retrieves all custom roles belonging to the given organization.
 *
 * Single-field `where('organizationId', '==', orgId)` — no composite index required.
 */
export async function getCustomRoles(orgId: string): Promise<Role[]> {
    try {
        const q = query(
            collection(db, COLLECTION_NAME),
            where('organizationId', '==', orgId)
        );
        const snapshot = await getDocs(q);

        return snapshot.docs.map((docItem) => formatDocumentDates({id: docItem.id, ...docItem.data()}) as Role);
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get custom roles for organization ${orgId}`);
    }
}

/**
 * Retrieves all roles visible to an organization: system roles first,
 * then the organization's custom roles.
 */
export async function getRolesByOrganization(orgId: string): Promise<Role[]> {
    try {
        const [systemRoles, customRoles] = await Promise.all([
            getSystemRoles(),
            getCustomRoles(orgId),
        ]);

        return [...systemRoles, ...customRoles];
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get roles for organization ${orgId}`);
    }
}

/**
 * Creates a new custom role with an auto-generated Firestore document ID.
 *
 * Returns the generated document ID.
 */
export async function createRole(data: CreateRoleInput): Promise<string> {
    try {
        const docRef = doc(collection(db, COLLECTION_NAME));
        const roleId = docRef.id;

        await setDoc(docRef, {
            ...data,
            type: 'custom',
            createdBy: data.createdBy ?? null,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        });

        return roleId;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to create role');
    }
}

/**
 * Updates an existing role document with partial data.
 *
 * System-role names are immutable — if the existing document is a system role
 * and the payload carries a `name` value, the update is refused BEFORE any
 * write. Permission / description updates on system roles are allowed (the
 * reset-to-default flow relies on this). Undefined fields are stripped before
 * writing. `updatedAt` is set to the current server timestamp.
 */
export async function updateRole(roleId: string, data: UpdateRoleInput): Promise<void> {
    try {
        const snapshot = await getDoc(roleDocRef(roleId));

        if (snapshot.exists() && snapshot.data().type === 'system' && data.name !== undefined) {
            throw new FirestoreServiceError('permission-denied', 'System role names cannot be changed');
        }

        await updateDoc(roleDocRef(roleId), stripUndefined({
            ...data,
            updatedAt: serverTimestamp(),
        }));
    } catch (error: unknown) {
        if (error instanceof FirestoreServiceError) {
            throw error;
        }

        throw mapToFirestoreServiceError(error, `Failed to update role ${roleId}`);
    }
}

/**
 * Deletes a role document by ID.
 *
 * System roles are immutable — deletion is refused at the service layer even
 * if a caller skips the UI affordances. A missing document is allowed through
 * to `deleteDoc` (idempotent delete, matches Firestore semantics). Callers are
 * still responsible for blocking roles assigned to users.
 */
export async function deleteRole(roleId: string): Promise<void> {
    try {
        const snapshot = await getDoc(roleDocRef(roleId));

        if (snapshot.exists() && snapshot.data().type === 'system') {
            throw new FirestoreServiceError('permission-denied', 'System roles cannot be deleted');
        }

        await deleteDoc(roleDocRef(roleId));
    } catch (error: unknown) {
        if (error instanceof FirestoreServiceError) {
            throw error;
        }

        throw mapToFirestoreServiceError(error, `Failed to delete role ${roleId}`);
    }
}

/**
 * Ensures the system role catalog exists in Firestore.
 *
 * Existing documents are NEVER overwritten (no merge). Runs sequentially so a
 * single shared catalog can be seeded idempotently from any client.
 *
 * Returns the number of documents created.
 */
export async function ensureSystemRoles(catalog: SystemRoleDefinition[], createdBy: string | null = null): Promise<{created: number}> {
    let created = 0;

    try {
        for (const def of catalog) {
            const docRef = roleDocRef(def.id);
            const snapshot = await getDoc(docRef);

            if (snapshot.exists()) {
                continue;
            }

            await setDoc(docRef, {
                id: def.id,
                name: def.name,
                description: def.description,
                type: 'system',
                permissions: def.permissions,
                organizationId: null,
                createdBy,
                updatedBy: createdBy,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
            });
            created += 1;
        }

        return {created};
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to ensure system roles');
    }
}
