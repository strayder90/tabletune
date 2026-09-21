import {collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where} from 'firebase/firestore';
import type {DocumentReference} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {mapToFirestoreServiceError} from '@/services/errors';
import {formatDocumentDates} from '@/utils/date-utils';
import type {CreateRoleInput, Role, RoleKind, UpdateRoleInput} from '@/types/firestore';
import {defaultRoleDocId, DEFAULT_ORG_ROLE_DEFINITIONS} from '@/modules/permissions/constants/roleCatalog';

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
 * Retrieves all roles belonging to the given organization.
 *
 * Single-field `where('organizationId', '==', orgId)` — no composite index
 * required. There are no global/system roles anymore: EVERY role document is
 * organization-owned, so this query is the complete role list for an org.
 */
export async function getRolesByOrganization(orgId: string): Promise<Role[]> {
    try {
        const q = query(
            collection(db, COLLECTION_NAME),
            where('organizationId', '==', orgId)
        );
        const snapshot = await getDocs(q);

        return snapshot.docs.map((docItem) => formatDocumentDates({id: docItem.id, ...docItem.data()}) as Role);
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
 * Every role is organization-owned; the organization boundary is enforced by
 * the Firestore security rules (org-admins can update only their own org's
 * roles, and `organizationId` / `type` are immutable there). The service layer
 * simply writes through. Undefined fields are stripped before writing.
 * `updatedAt` is set to the current server timestamp.
 */
export async function updateRole(roleId: string, data: UpdateRoleInput): Promise<void> {
    try {
        await updateDoc(roleDocRef(roleId), stripUndefined({
            ...data,
            updatedAt: serverTimestamp(),
        }));
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to update role ${roleId}`);
    }
}

/**
 * Deletes a role document by ID.
 *
 * All roles are organization-owned — deletion is authorized (or denied) by the
 * Firestore security rules (`venue_owner` of the owning org only). A missing
 * document is allowed through to `deleteDoc` (idempotent delete, matches
 * Firestore semantics). Callers are still responsible for blocking roles
 * assigned to users.
 */
export async function deleteRole(roleId: string): Promise<void> {
    try {
        await deleteDoc(roleDocRef(roleId));
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to delete role ${roleId}`);
    }
}

/**
 * Ensures the default organization-owned roles (Manager / Hostess / Staff)
 * exist for the given organization.
 *
 * The role documents are organization-scoped with deterministic namespaced ids
 * (`<orgId>:<kind>`, see `defaultRoleDocId`) — each organization owns
 * independent copies, so seeding/editing one organization's defaults can never
 * affect another's. Existing documents are NEVER overwritten (no merge). Runs
 * sequentially so a single org's defaults can be seeded idempotently.
 *
 * The security rules authorize this because the caller is an org admin
 * (`roleIn(['venue_owner', 'manager'])`) writing `organizationId == getUserOrgId()`.
 *
 * Returns the number of documents created.
 */
export async function ensureOrgDefaultRoles(orgId: string, createdBy: string | null = null): Promise<{created: number}> {
    let created = 0;

    try {
        for (const def of DEFAULT_ORG_ROLE_DEFINITIONS) {
            const roleId = defaultRoleDocId(orgId, def.kind);
            const docRef = roleDocRef(roleId);
            const snapshot = await getDoc(docRef);

            if (snapshot.exists()) {
                continue;
            }

            await setDoc(docRef, {
                name: def.name,
                description: def.description,
                type: 'custom',
                permissions: def.permissions,
                organizationId: orgId,
                kind: def.kind,
                createdBy,
                updatedBy: createdBy,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
            });
            created += 1;
        }

        return {created};
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to ensure default roles for organization ${orgId}`);
    }
}

/**
 * Resolves the org role document id for a default role kind by name.
 *
 * Looks up the org's role list (already fetched) for the seeded default
 * matching `kind`. Returns `null` when the org's copy was deleted or renamed,
 * so callers can fall back to omitting `roleId` without failing the write.
 */
export function findDefaultRoleByKind(roles: Role[] | undefined, kind: RoleKind): Role | null {
    if (!roles) {
        return null;
    }

    return roles.find((role) => role.kind === kind) ?? null;
}
