/**
 * What the app was doing, and what people read when it did not work. Every text here is complete, so that it can be translated.
 *
 * The first word decides what a failure means: `load` can always be repeated, `create` can make something twice, and everything else
 * ends in the same state when it is done again.
 */
export const OPERATIONS = {
    'use-app': 'Something went wrong',
    'open-page': 'This page stopped working',
    'sign-in': 'You could not be signed in',
    'sign-out': 'You could not be signed out',
    'confirm-password': 'Your password was not accepted',
    'change-password': 'Your password wasn’t changed',
    'save-profile': 'Your details weren’t saved',
    'save-preferences': 'Your preferences weren’t saved',
    'load-account': 'Unable to load your account',
    'load-dashboard': 'Unable to load the overview',
    'load-reservations': 'Unable to load the reservations',
    'load-schedule': 'Unable to load the schedule',
    'load-guests': 'Unable to load the guest details',
    'load-availability': 'Unable to say which tables are free',
    'create-reservation': 'The reservation wasn’t saved',
    'change-reservation': 'The reservation wasn’t saved',
    'move-reservation': 'The reservation wasn’t moved',
    'delete-reservation': 'The reservation wasn’t deleted',
    'check-in': 'The guests weren’t checked in',
    'assign-table': 'The table wasn’t assigned',
    'free-table': 'The table wasn’t freed',
    'load-tables': 'Unable to load the tables',
    'save-table': 'The table wasn’t saved',
    'delete-table': 'The table wasn’t deleted',
    'load-floors': 'Unable to load the floor maps',
    'load-floor': 'Unable to load the floor',
    'create-floor': 'The floor map wasn’t created',
    'save-floor': 'The floor wasn’t saved',
    'activate-floor': 'The floor in use wasn’t changed',
    'delete-floor': 'The floor map wasn’t deleted',
    'import-floor': 'The floor plan can’t be used',
    'export-floor': 'The floor wasn’t exported',
    'load-events': 'Unable to load the events',
    'load-event': 'Unable to load the event',
    'create-event': 'The event wasn’t created',
    'save-event': 'The event wasn’t saved',
    'delete-event': 'The event wasn’t deleted',
    'load-venues': 'Unable to load the venues',
    'create-venue': 'The venue wasn’t created',
    'save-venue': 'The venue wasn’t saved',
    'delete-venue': 'The venue wasn’t deleted',
    'load-team': 'Unable to load the team',
    'create-employee': 'The employee wasn’t added',
    'save-employee': 'The employee wasn’t saved',
    'delete-employee': 'The employee wasn’t deleted',
    'send-password-email': 'The password setup email wasn’t sent',
    'load-roles': 'Unable to load the roles',
    'create-role': 'The role wasn’t created',
    'save-role': 'The role wasn’t saved',
    'delete-role': 'The role wasn’t deleted',
    'load-report': 'Unable to load the report',
    'load-administration': 'Unable to load the administration',
    'approve-request': 'The request wasn’t approved',
    'decline-request': 'The request wasn’t declined',
    'change-customer': 'The change wasn’t saved',
    'delete-customer': 'The customer wasn’t deleted',
    'load-payments': 'Unable to load the payments',
    'load-support': 'Unable to load the support messages',
    'change-support': 'The change wasn’t saved',
    'create-support': 'Your message wasn’t sent',
    'request-plan': 'The plan wasn’t requested',
    'request-deletion': 'The deletion wasn’t requested',
    'cancel-deletion': 'The request wasn’t cancelled',
} as const;

export type Operation = keyof typeof OPERATIONS;

/** "check-in" becomes "Check in". */
export function nameOperation(operation: Operation): string {
    const words = operation.replaceAll('-', ' ');

    return words.charAt(0).toUpperCase() + words.slice(1);
}

export const isLoading = (operation: Operation): boolean => operation.startsWith('load-');
/** Approving a request makes an organization and a login, so it counts too. */
export const isCreating = (operation: Operation): boolean => operation.startsWith('create-') || operation === 'approve-request';
export const isDeleting = (operation: Operation): boolean => operation.startsWith('delete-');
