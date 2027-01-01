const HOUR_MS = 60 * 60 * 1000;

/** The limit of `asksForDeletion` in `firestore.rules`. */
export const MAX_DELETION_REASON_LENGTH = 500;

/** The owner has a day to change their mind, and TableTune then has a day to delete the organization. */
export function getDeletionWindow(requestedAt: string): {from: string; until: string} {
    const asked = Date.parse(requestedAt);

    return {from: new Date(asked + 24 * HOUR_MS).toISOString(), until: new Date(asked + 48 * HOUR_MS).toISOString()};
}
