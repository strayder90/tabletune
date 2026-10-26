import type {AuthFieldError} from '@modules/settings/types';

/** Fallback shown when an error carries no usable message (and when there is no error). */
const GENERIC_AUTH_ERROR_MESSAGE = 'Something went wrong. Please try again.';

/**
 * Auth error code → the input whose inline error should carry the message.
 *
 * Codes absent from this table are NOT attributable to one input (`field:
 * null`) — the caller renders them at form level. The keys mirror Firebase
 * Auth's codes, which the authorization service maps into
 * `AuthorizationServiceError.code`; `auth/invalid-credential` is the modern
 * replacement for `auth/wrong-password` and is mapped to the same field.
 */
const FIELD_BY_ERROR_CODE: Record<string, AuthFieldError['field']> = {
    'auth/wrong-password': 'currentPassword',
    'auth/invalid-credential': 'currentPassword',
    'auth/user-mismatch': 'currentPassword',
    'auth/weak-password': 'newPassword',
    'auth/email-already-in-use': 'email',
    'auth/invalid-email': 'email',
};

/**
 * Maps an auth failure onto a form field + the message to show.
 *
 * The message is read verbatim from the error, which the authorization service
 * already fills from its `AUTH_ERROR_MESSAGES` table — the settings module
 * deliberately keeps no second copy of that table (and no import of the
 * `authorization` module's internals), so the copy can never drift.
 *
 * The parameter is typed structurally rather than with the
 * `AuthorizationServiceError` class: any value carrying a `code` string and a
 * `message` string works, and no cross-module import is needed. Never throws.
 */
export function mapAuthErrorToField(error: {code: string; message: string} | null): AuthFieldError {
    if (!error) {
        return {field: null, message: GENERIC_AUTH_ERROR_MESSAGE};
    }

    const message: string = error.message.trim();

    return {
        field: FIELD_BY_ERROR_CODE[error.code] ?? null,
        message: message.length > 0 ? message : GENERIC_AUTH_ERROR_MESSAGE,
    };
}

/**
 * Turns the two possible sources of a field error into MUI `TextField` props.
 *
 * A field can fail twice over: React Hook Form's schema validation (rendered
 * first — it is what the user can act on immediately) and a failed auth call
 * attributed to that same input by `mapAuthErrorToField`. Both collapse into the
 * `error` / `helperText` pair a `TextField` expects, so the security forms never
 * branch on the source and an unattributable auth failure is never mislabelled
 * onto an input.
 *
 * Pure and total: returns `{error: false}` when neither source applies.
 */
export function resolveAuthFieldProps(
    fieldName: Exclude<AuthFieldError['field'], null>,
    formMessage: string | undefined,
    authFieldError: AuthFieldError | null
): {error: boolean; helperText?: string} {
    if (formMessage) {
        return {error: true, helperText: formMessage};
    }

    if (authFieldError?.field === fieldName) {
        return {error: true, helperText: authFieldError.message};
    }

    return {error: false};
}
