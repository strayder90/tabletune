import {addDoc, collection, deleteDoc, doc, query, serverTimestamp, setDoc, updateDoc, where} from 'firebase/firestore';
import type {DocumentReference} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {getDoc, getDocs} from '@/services/timedReads';
import {FirestoreServiceError, isFirestoreServiceError, mapToFirestoreServiceError} from '@/services/errors';
import {formatDocumentDates} from '@/utils/date-utils';
import type {CreateRoleInput, Role, RoleKind, UpdateRoleInput} from '@/types/firestore';
import {
    DEFAULT_ROLE_KIND_DESCRIPTIONS,
    DEFAULT_ROLE_KIND_LABELS,
    DEFAULT_ROLE_KINDS,
    DEFAULT_ROLE_MASK_BY_KIND,
    defaultRoleDocId,
    roleInUseMessage,
} from '@/modules/permissions/constants/roleCatalog';

const COLLECTION_NAME = 'roles' as const;

function roleDocRef(roleId: string): DocumentReference {
    return doc(db, COLLECTION_NAME, roleId);
}

/**
 * A role saved before the Scheduler had its own permission uses its
 * `reservations` value there, until the role is saved again. `roleMask` in
 * `firestore.rules` falls back the same way.
 */
function withSchedulePermission(permissions: unknown): unknown {
    if (!isPlainObject(permissions) || permissions.schedule !== undefined || permissions.reservations === undefined) {
        return permissions;
    }

    return {...permissions, schedule: permissions.reservations};
}

/**
 * Normalizes a raw Firestore role document into the canonical `Role` shape.
 *
 * Legacy/custom role documents may lack the `permissions`/`capabilities` maps
 * entirely (docs created before the bitmask refactor, or written by other
 * clients). The `Role` type declares them required, so defaulting here — at
 * the read boundary — keeps every downstream consumer (RoleCard, stats, edit
 * prefill) safe from `Object.values(undefined)` crashes.
 */
function normalizeRoleDoc(id: string, data: Record<string, unknown>): Role {
    return formatDocumentDates({
        id,
        ...data,
        permissions: withSchedulePermission(data.permissions ?? {}),
        capabilities: data.capabilities ?? {},
    }) as Role;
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

        return normalizeRoleDoc(snapshot.id, snapshot.data());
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

        return snapshot.docs
            .map((docItem) => normalizeRoleDoc(docItem.id, docItem.data()))
            // Custom roles come after the default ones, by name; their ids are random.
            .sort((a, b) => Number(!a.kind) - Number(!b.kind) || (a.kind ? 0 : a.name.localeCompare(b.name)));
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get roles for organization ${orgId}`);
    }
}

/** Creates a custom role. The rules allow this only for the owner of the organization. */
export async function createRole(data: CreateRoleInput): Promise<string> {
    try {
        const docRef = await addDoc(collection(db, COLLECTION_NAME), {
            ...data,
            updatedBy: data.createdBy,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        });

        return docRef.id;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to create role');
    }
}

/**
 * Deletes a custom role that nobody has any more. The rules can't look up who
 * has a role, so that is checked here: without their role people lose all access.
 */
export async function deleteRole(roleId: string, orgId: string): Promise<void> {
    try {
        const {size} = await getDocs(query(
            collection(db, 'users'),
            where('organizationId', '==', orgId),
            where('roleId', '==', roleId)
        ));

        if (size > 0) {
            throw new FirestoreServiceError('role-in-use', roleInUseMessage(size));
        }

        await deleteDoc(roleDocRef(roleId));
    } catch (error: unknown) {
        if (isFirestoreServiceError(error)) throw error;
        throw mapToFirestoreServiceError(error, `Failed to delete role ${roleId}`);
    }
}

/**
 * Updates an existing role document with partial data.
 *
 * Every role is organization-owned; the organization boundary is enforced by
 * the Firestore security rules (org-admins can update only their own org's
 * roles, and `organizationId` is immutable there). The service layer simply
 * writes through. Undefined fields are stripped before writing. `updatedAt`
 * is set to the current server timestamp.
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
 * Type guard for a plain JSON object (the shape of a Firestore map field).
 *
 * Arrays and `null` are rejected: a legacy doc can store `permissions` as a
 * `string[]` and `capabilities` as `null`, and `Object.hasOwn` throws on
 * `null`. Narrowing here lets the seeding pass inspect both maps safely.
 */
function isPlainObject(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Ensures the default organization-owned roles (Manager / Hostess / Staff)
 * exist for the given organization.
 *
 * The role documents are organization-scoped with deterministic namespaced ids
 * (`<orgId>:<kind>`, see `defaultRoleDocId`) — each organization owns
 * independent copies, so seeding/editing one organization's defaults can never
 * affect another's. Existing documents are NEVER overwritten (no merge), but a
 * legacy document storing the old flat `permissions: string[]` shape (or a
 * new-shape doc missing/malformed `capabilities`) is upgraded IN PLACE to the
 * canonical bitmask maps.
 *
 * Existing canonical documents are completed ADDITIVELY with any capability
 * key introduced after they were written (e.g. `floorPreview.view`): only keys
 * absent from the stored map are added, an explicit `true`/`false` is never
 * changed, and no key is ever removed. An already-complete map is a silent
 * no-op (no write at all). This keeps a deliberate admin "off" (`false`)
 * intact while preventing a new capability from silently disappearing on
 * deploy.
 *
 * Runs sequentially so a single org's defaults can be seeded idempotently.
 *
 * The security rules authorize this because the caller is an org admin
 * (`roleIn(['venue_owner', 'manager'])`) writing org-scoped docs whose `kind`
 * is one of the three defaults (`request.resource.data.kind in [...]`).
 *
 * Returns the number of documents CREATED (upgrades/backfills are not counted).
 */
export async function ensureOrgDefaultRoles(orgId: string, createdBy: string | null = null): Promise<{created: number}> {
    let created = 0;

    try {
        for (const kind of DEFAULT_ROLE_KINDS) {
            const roleId = defaultRoleDocId(orgId, kind);
            const docRef = roleDocRef(roleId);
            const snapshot = await getDoc(docRef);

            if (!snapshot.exists()) {
                await setDoc(docRef, {
                    name: DEFAULT_ROLE_KIND_LABELS[kind],
                    description: DEFAULT_ROLE_KIND_DESCRIPTIONS[kind],
                    permissions: DEFAULT_ROLE_MASK_BY_KIND[kind].permissions,
                    capabilities: DEFAULT_ROLE_MASK_BY_KIND[kind].capabilities,
                    organizationId: orgId,
                    kind,
                    createdBy,
                    updatedBy: createdBy,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                });
                created += 1;

                continue;
            }

            // Legacy in-place upgrade: old role docs stored `permissions` as a
            // string[] (no `capabilities` at all), and other clients can leave
            // either map null/array/missing. Reconcile those against the
            // canonical defaults without dropping the document during seed.
            const data = snapshot.data() as {permissions?: unknown; capabilities?: unknown};

            if (!isPlainObject(data.permissions) || !isPlainObject(data.capabilities)) {
                await updateDoc(docRef, stripUndefined({
                    permissions: DEFAULT_ROLE_MASK_BY_KIND[kind].permissions,
                    capabilities: DEFAULT_ROLE_MASK_BY_KIND[kind].capabilities,
                    updatedAt: serverTimestamp(),
                }));

                continue;
            }

            // Additive backfill: a canonical doc written before a capability
            // key existed is completed with ONLY the absent keys. Explicit
            // booleans (including a deliberate `false`) and unknown extra keys
            // are preserved — never overwrite, never delete, never dot-path.
            const defaults = DEFAULT_ROLE_MASK_BY_KIND[kind];
            const missing: Record<string, boolean> = {};

            for (const [key, value] of Object.entries(defaults.capabilities)) {
                if (!Object.hasOwn(data.capabilities, key)) {
                    missing[key] = value;
                }
            }

            if (Object.keys(missing).length === 0) {
                continue;
            }

            await updateDoc(docRef, {
                capabilities: {...data.capabilities, ...missing},
                updatedAt: serverTimestamp(),
            });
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
