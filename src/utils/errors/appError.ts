import {CHANGED_MEANWHILE_CODE, InvalidInputError, RefusedError, UNCONFIRMED_CODE} from '@/services/errors';
import {readCatalog} from '@/utils/errors/catalog';
import type {ErrorCode} from '@/utils/errors/catalog';
import {isCreating, isDeleting, isLoading, OPERATIONS} from '@/utils/errors/operations';
import type {Operation} from '@/utils/errors/operations';
import type {AppError, Outcome, ShownError} from '@/utils/errors/types';

/** Every cause we know, and what it means to people. Only these may appear in the details, so a code of our own goes in here too. */
const CODES: Record<string, ErrorCode> = {
    'aborted': 'TT-DB-001',
    'already-exists': 'TT-DB-005',
    'cancelled': 'TT-DB-001',
    'data-loss': 'TT-DB-001',
    'deadline-exceeded': 'TT-NET-002',
    'failed-precondition': 'TT-DB-005',
    'internal': 'TT-DB-001',
    'invalid-argument': 'TT-DB-005',
    'missing-index': 'TT-DB-004',
    'not-found': 'TT-DB-003',
    'out-of-range': 'TT-DB-005',
    'permission-denied': 'TT-PERM-001',
    'resource-exhausted': 'TT-DB-002',
    'unauthenticated': 'TT-AUTH-002',
    'unavailable': 'TT-NET-001',
    'unimplemented': 'TT-DB-001',
    [UNCONFIRMED_CODE]: 'TT-NET-003',
    'auth/email-already-in-use': 'TT-USR-001',
    'auth/invalid-credential': 'TT-AUTH-001',
    'auth/invalid-email': 'TT-USR-002',
    'auth/network-request-failed': 'TT-NET-001',
    'auth/not-authenticated': 'TT-AUTH-002',
    'auth/operation-not-allowed': 'TT-AUTH-006',
    'auth/requires-recent-login': 'TT-AUTH-002',
    'auth/too-many-requests': 'TT-AUTH-003',
    'auth/unknown': 'TT-AUTH-006',
    'auth/user-disabled': 'TT-AUTH-004',
    'auth/user-mismatch': 'TT-AUTH-001',
    'auth/user-not-found': 'TT-AUTH-001',
    'auth/user-token-expired': 'TT-AUTH-002',
    'auth/weak-password': 'TT-AUTH-005',
    'auth/wrong-password': 'TT-AUTH-001',
    'app/code-not-loaded': 'TT-APP-002',
    [CHANGED_MEANWHILE_CODE]: 'TT-RES-006',
    'deletion/incomplete': 'TT-DEL-001',
    'event/not-found': 'TT-EVT-001',
    'floor/changed': 'TT-FLR-005',
    'floor/image-failed': 'TT-FLR-006',
    'floor/too-large': 'TT-FLR-003',
    'floor/unreadable-file': 'TT-FLR-004',
    'floor-map-in-use': 'TT-FLR-001',
    'floor-map-reserved': 'TT-FLR-002',
    'floor-too-large': 'TT-FLR-003',
    'guest/not-saved': 'TT-GST-001',
    'organizations/slug-taken': 'TT-ORG-001',
    'requests/already-answered': 'TT-ORG-002',
    'reservation/capacity': 'TT-RES-002',
    'reservation/invalid-guests': 'TT-RES-004',
    'reservation/invalid-scope': 'TT-RES-005',
    'reservation/invalid-table': 'TT-RES-005',
    'reservation/invalid-time': 'TT-RES-004',
    'reservation/not-available': 'TT-RES-003',
    'reservation/not-found': 'TT-RES-003',
    'reservation/table-conflict': 'TT-RES-001',
    'role-in-use': 'TT-PERM-002',
    'support/refused': 'TT-SUP-001',
    'table/duplicate-name': 'TT-TBL-002',
    'table/reserved': 'TT-TBL-001',
    'too-many-changes': 'TT-FLR-003',
    'too-many-tables': 'TT-FLR-003',
};

/** What a missing document is called where people work with it. */
const MISSING: Partial<Record<Operation, ErrorCode>> = {
    'assign-table': 'TT-RES-003',
    'change-reservation': 'TT-RES-003',
    'check-in': 'TT-RES-003',
    'delete-reservation': 'TT-RES-003',
    'free-table': 'TT-RES-003',
    'load-event': 'TT-EVT-001',
    'move-reservation': 'TT-RES-003',
    'save-event': 'TT-EVT-001',
};

/** Without 0, O, 1 and I, which sound or look alike when somebody reads a reference out on the phone. */
const LETTERS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

function createReference(): string {
    const letters = [...crypto.getRandomValues(new Uint8Array(8))].map((byte) => LETTERS[byte % LETTERS.length]).join('');

    return `${letters.slice(0, 4)}-${letters.slice(4)}`;
}

/** The names of the pages. An address can hold the id of a booking, a venue or a customer, so only these words are taken from it. */
const PAGES = new Set([
    'add', 'admin', 'administration', 'analytics', 'assign', 'customers', 'dashboard', 'details', 'edit', 'events', 'floor', 'floor-maps', 'floors',
    'general', 'account', 'manage', 'onboarding', 'operations', 'pricing', 'requests', 'reservations', 'roles', 'schedule', 'security', 'settings',
    'staff', 'support', 'tables', 'venues', 'welcome',
]);

export function describePage(pathname: string): string {
    return pathname.split('/').filter((part) => PAGES.has(part)).join(' / ') || 'start';
}

type Incident = Pick<AppError, 'reference' | 'happenedAt' | 'page' | 'isOnline'>;

const startIncident = (): Incident => ({
    reference: createReference(), happenedAt: new Date().toISOString(), page: describePage(window.location.pathname), isOnline: navigator.onLine,
});

/** The same error keeps its reference, however often and wherever it is drawn. Forgotten together with the error. */
const incidents = new WeakMap<object, {incident: Incident; shown: Map<Operation, AppError>}>();

/** The code of an error of Firebase, of a service or of the browser. Firestore's own exist with and without its name in front. */
function readCode(error: unknown): string {
    if (typeof error !== 'object' || error === null || !('code' in error) || typeof error.code !== 'string') return 'unknown';

    const code = error.code.replace(/^firestore\//, '');

    if (Object.hasOwn(CODES, code)) return code;

    return code.startsWith('auth/') ? 'auth/unknown' : 'unknown';
}

function readOutcome(cause: string, operation: Operation): Outcome {
    if (cause === 'deletion/incomplete' || cause === 'guest/not-saved') return 'partial';

    return cause === UNCONFIRMED_CODE && !isLoading(operation) ? 'unknown' : 'failed';
}

function describeUnknown(operation: Operation): string {
    if (operation === 'change-password') return 'The connection was interrupted. Your password may already have been changed. Next time, sign in with the new one first and with the old one if that doesn’t work.';

    if (isCreating(operation)) return 'The connection was interrupted while saving. It may already have been saved. Look for it before you save it again, so that it isn’t there twice.';

    if (isDeleting(operation)) return 'The connection was interrupted while deleting. It may already be gone. Deleting it again is safe.';

    return 'The connection was interrupted while saving. Your change may already have been saved. Saving it again is safe.';
}

function build(error: unknown, operation: Operation, incident: Incident): AppError {
    const cause = readCode(error);
    const outcome = readOutcome(cause, operation);
    const code = (cause === 'unknown' && operation === 'open-page' && 'TT-APP-003') || (cause === 'not-found' && MISSING[operation]) || CODES[cause] || 'TT-APP-001';
    const {category, severity = 'error', title = OPERATIONS[operation], message} = readCatalog(code);

    return {
        code, category, severity, title, operation, outcome, cause,
        // Only what the app itself has written for people. The words of Firebase can hold ids, names and links.
        message: error instanceof RefusedError ? error.message : outcome === 'unknown' ? describeUnknown(operation) : message,
        canRepeat: outcome !== 'unknown' || !isCreating(operation),
        ...incident,
    };
}

/** Turns whatever was thrown into something that can be shown. Never throws, and gives the same answer for the same error. */
export function toAppError(error: unknown, operation: Operation = 'use-app'): AppError {
    if (typeof error !== 'object' || error === null) return build(error, operation, startIncident());

    const known = incidents.get(error) ?? {incident: startIncident(), shown: new Map<Operation, AppError>()};
    const shown = known.shown.get(operation) ?? build(error, operation, known.incident);

    known.shown.set(operation, shown);
    incidents.set(error, known);

    return shown;
}

/** For a page, whose query has no error most of the time. */
export const toLoadError = (error: unknown, operation: Operation): AppError | null => error ? toAppError(error, operation) : null;

/** For a form or a banner. Something that is not filled in right yet needs only its sentence. */
export function toShownError(error: unknown, operation: Operation): ShownError | null {
    return error instanceof InvalidInputError ? error.message : toLoadError(error, operation);
}

/** Something new that may already be there must not be sent a second time. */
export const isUnsafeToRepeat = (error: ShownError | null | undefined): boolean => Boolean(error) && typeof error !== 'string' && !error!.canRepeat;
