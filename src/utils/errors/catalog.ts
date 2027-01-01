import type {ErrorCategory, ErrorSeverity} from '@/utils/errors/types';

interface CatalogEntry {
    category: ErrorCategory;
    message: string;
    /** Left out when the title says what wasn't done, such as "The reservation wasn't saved". */
    title?: string;
    severity?: ErrorSeverity;
}

const entry = (category: ErrorCategory, message: string, more: Omit<CatalogEntry, 'category' | 'message'> = {}): CatalogEntry =>
    ({category, message, ...more});

const WARNING = {severity: 'warning'} as const;

/** What people read. What support does with a code is in docs/engineering/error-catalog.md; a test keeps the two complete. */
export const CATALOG = {
    'TT-APP-001': entry('application', 'TableTune couldn’t complete this action. If the problem continues, share the error details with support.'),
    'TT-APP-002': entry('application', 'A part of the app could not be downloaded. Check your connection and reload the page. Changes that were not saved yet may be lost.', {title: 'This page could not be opened'}),
    'TT-APP-003': entry('application', 'Reload the page to continue. Changes that were not saved yet may be lost.', {title: 'This page stopped working'}),
    'TT-NET-001': entry('connection', 'TableTune can’t reach the server. Check your internet connection and try again.'),
    'TT-NET-002': entry('connection', 'The server is taking too long to answer. Check your internet connection and try again.'),
    'TT-NET-003': entry('connection', 'The connection was interrupted while saving. Your change may already have been saved.', {...WARNING, title: 'We couldn’t confirm that this was saved'}),
    'TT-DB-001': entry('database', 'The server could not complete this. Try again in a moment.'),
    'TT-DB-002': entry('database', 'The server is busy at the moment. Wait a little and try again.'),
    'TT-DB-003': entry('missing data', 'This entry no longer exists. Somebody may have deleted it. Refresh to see what is there now.'),
    'TT-DB-004': entry('database', 'This list is still being prepared on the server. Try again in a few minutes.'),
    'TT-DB-005': entry('database', 'The server did not accept this request. Try again. If the problem continues, share the error details with support.'),
    'TT-PERM-001': entry('permission', 'Your current permissions don’t allow this. Contact your manager if you need access.', {title: 'You don’t have access'}),
    'TT-PERM-002': entry('permission', 'People still have this role. Give them another one first.', {...WARNING, title: 'This role is still in use'}),
    'TT-AUTH-001': entry('authentication', 'Invalid email or password. Please try again.', WARNING),
    'TT-AUTH-002': entry('authentication', 'Your session has expired. Sign in again to continue.', {...WARNING, title: 'Please sign in again'}),
    'TT-AUTH-003': entry('authentication', 'Too many attempts. Please wait a moment and try again.', WARNING),
    'TT-AUTH-004': entry('authentication', 'This account has been disabled. Contact your administrator.'),
    'TT-AUTH-005': entry('authentication', 'The password is too weak. Use at least 8 characters.', WARNING),
    'TT-AUTH-006': entry('authentication', 'The server could not check this login. Try again in a moment.'),
    'TT-RES-001': entry('conflict', 'Another reservation is using this table during the selected time. Choose another table or change the reservation time.', {...WARNING, title: 'Table already reserved'}),
    'TT-RES-002': entry('validation', 'The selected table can’t accommodate this number of guests. Choose a larger table or adjust the guest count.', {...WARNING, title: 'This table is too small'}),
    'TT-RES-003': entry('conflict', 'Somebody else has changed, moved or deleted this reservation. Look at the list to see the latest reservations.', {...WARNING, title: 'Reservation no longer available'}),
    'TT-RES-004': entry('validation', 'Check the date, the time and the number of guests.', WARNING),
    'TT-RES-005': entry('validation', 'The reservation doesn’t fit the chosen venue, event or table. Close this form and open it again.'),
    'TT-RES-006': entry('conflict', 'A colleague saved something else in the same place. Save again to use your version instead.', {...WARNING, title: 'A colleague changed this too'}),
    'TT-GST-001': entry('database', 'The reservation is saved, but the details of the guest were not. Save again to repeat only that.', {title: 'Guest details weren’t saved'}),
    'TT-TBL-001': entry('conflict', 'A table with reservations can’t be deleted.', {...WARNING, title: 'This table has reservations'}),
    'TT-TBL-002': entry('validation', 'Every table of a floor needs a name of its own.', WARNING),
    'TT-FLR-001': entry('conflict', 'This floor map is linked to an event. Review the events before deleting it.', {...WARNING, title: 'This floor map is still in use'}),
    'TT-FLR-002': entry('conflict', 'A table of this floor map has a current or past reservation.', {...WARNING, title: 'This floor map has reservations'}),
    'TT-FLR-003': entry('limit', 'This floor is too large to save at once.', WARNING),
    'TT-FLR-004': entry('validation', 'The file is damaged or is not a TableTune floor plan.', WARNING),
    'TT-FLR-005': entry('conflict', 'Somebody else has changed this floor. Discard your changes to load the latest floor.', {...WARNING, title: 'This floor has changed'}),
    'TT-FLR-006': entry('application', 'The picture of the floor could not be made. Try again or use another format.'),
    'TT-EVT-001': entry('missing data', 'This event no longer exists, or you can’t see it.', {title: 'Event not available'}),
    'TT-ORG-001': entry('conflict', 'Another customer already uses this ending. Choose another one.', {...WARNING, title: 'This ending is taken'}),
    'TT-ORG-002': entry('conflict', 'Somebody has already answered this request. Refresh to see what was decided.', {...WARNING, title: 'Already answered'}),
    'TT-USR-001': entry('conflict', 'An account with this email already exists. Use another email.', {...WARNING, title: 'This email is already in use'}),
    'TT-USR-002': entry('validation', 'The email address is not valid. Please check it and try again.', WARNING),
    'TT-DEL-001': entry('deletion', 'Only a part was deleted. Delete it again to remove the rest. If that doesn’t work, contact support.', {...WARNING, title: 'The deletion is incomplete'}),
    'TT-SUP-001': entry('limit', 'You can send one message every 5 minutes, so please try again a little later. If it still fails, write to us by email.', WARNING),
} as const satisfies Record<string, CatalogEntry>;

export type ErrorCode = keyof typeof CATALOG;

export const readCatalog = (code: ErrorCode): CatalogEntry => CATALOG[code];
