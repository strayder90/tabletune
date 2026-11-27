#!/usr/bin/env node
/**
 * TableTune — users phone → phoneNumber migration
 *
 * Operator-run Admin SDK migration (never app startup):
 *   • backfill missing/null/blank `phoneNumber` only from a valid legacy `phone`;
 *   • normalize blank, invalid and missing values to `null`;
 *   • preserve existing non-blank canonical values;
 *   • delete the legacy `phone` field from every document that has it.
 *
 * DRY RUN by default. Pass `--apply` to write in batches of 400 with a 250 ms
 * pause between commits. Re-running is idempotent.
 *
 * USAGE:
 *   GOOGLE_APPLICATION_CREDENTIALS=service-account.json \
 *     node scripts/migrate-users-phone-number.mjs [--project <id>] [--apply]
 */
import {
    isMainModule,
    planUserDocument,
    runCli,
    runPhoneNumberMigration,
} from '#phone-number-migration';

export const userPhoneMigrationConfig = {
    label: 'Users phone-number migration',
    collectionName: 'users',
    planDocument: planUserDocument,
};

export function migrateUsersPhoneNumbers(options) {
    return runPhoneNumberMigration({config: userPhoneMigrationConfig, ...options});
}

/* node:coverage disable */
if (isMainModule(import.meta.url)) {
    process.exitCode = await runCli({config: userPhoneMigrationConfig});
}
/* node:coverage enable */
