#!/usr/bin/env node
/**
 * TableTune — guestProfiles phone → phoneNumber migration
 *
 * Operator-run Admin SDK migration (never app startup):
 *   • backfill `phoneNumber` from a non-blank legacy `phone`;
 *   • normalize missing/blank canonical values to `null`;
 *   • preserve existing non-blank canonical values;
 *   • delete the legacy `phone` field from every document that has it.
 *
 * DRY RUN by default. Pass `--apply` to write in batches of 400 with a 250 ms
 * pause between commits. Re-running is idempotent.
 *
 * USAGE:
 *   GOOGLE_APPLICATION_CREDENTIALS=service-account.json \
 *     node scripts/migrate-guest-profiles-phone-number.mjs [--project <id>] [--apply]
 */
import {
    isMainModule,
    planGuestProfileDocument,
    runCli,
    runPhoneNumberMigration,
} from '#phone-number-migration';

export const guestPhoneMigrationConfig = {
    label: 'Guest profiles phone-number migration',
    collectionName: 'guestProfiles',
    planDocument: planGuestProfileDocument,
};

export function migrateGuestProfilesPhoneNumbers(options) {
    return runPhoneNumberMigration({config: guestPhoneMigrationConfig, ...options});
}

/* node:coverage disable */
if (isMainModule(import.meta.url)) {
    process.exitCode = await runCli({config: guestPhoneMigrationConfig});
}
/* node:coverage enable */
