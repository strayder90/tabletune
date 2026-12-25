import {describe, expect, test} from 'vitest';
import CreditCardOutlined from '@mui/icons-material/CreditCardOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import PersonOutlineOutlined from '@mui/icons-material/PersonOutlineOutlined';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';

import {SETTINGS_CATEGORIES} from '@modules/settings/constants/settingsCategories';
import type {AccentToken} from '@modules/settings/types';

/**
 * The Tier 2 entries that ship COMMENTED OUT in `settingsCategories.ts` (see
 * `docs/settingsProgress.md` D4). They are preserved verbatim in the source for
 * a one-line re-enable, but they must never leak into the exported catalogue
 * the hub renders.
 */
const TIER_2_IDS: readonly string[] = [
    'venue',
    'reservations',
    'operations',
    'team-access',
    'notifications',
    'appearance',
    'integrations',
];

describe('SETTINGS_CATEGORIES', () => {
    // The catalogue order is the DOM order — never re-sort without a UI change.
    test('exposes the categories in the exact hub order', () => {
        expect(SETTINGS_CATEGORIES.map((category) => category.id)).toEqual(['account', 'security', 'general', 'billing']);
    });

    test('carries the verbatim title, description and meta copy per card', () => {
        expect(SETTINGS_CATEGORIES[0]).toMatchObject({
            id: 'account',
            title: 'Account',
            description: 'Manage your personal details and view your account information.',
            meta: 'Name, phone, email, role, venues',
        });
        expect(SETTINGS_CATEGORIES[1]).toMatchObject({
            id: 'security',
            title: 'Security',
            description: 'Update your password and email address.',
            meta: 'Password, email, password reset',
        });
        expect(SETTINGS_CATEGORIES[2]).toMatchObject({
            id: 'general',
            title: 'General',
            description: 'Set timezone, currency and date format preferences.',
            meta: 'Timezone, currency, date format',
        });
    });

    // Language is deferred (no i18n layer exists) — the General card must never
    // promise a control the app does not ship.
    test('omits the deferred language preference from the General copy', () => {
        const general = SETTINGS_CATEGORIES.find((category) => category.id === 'general');

        expect(general).toBeDefined();
        expect(`${general?.description} ${general?.meta}`.toLowerCase()).not.toContain('language');
    });

    test('maps each card to its catalogue icon and accent token', () => {
        const expected: ReadonlyArray<{id: string; icon: typeof SettingsOutlined; accentToken: AccentToken}> = [
            {id: 'account', icon: PersonOutlineOutlined, accentToken: 'blue'},
            {id: 'security', icon: LockOutlined, accentToken: 'orange'},
            {id: 'general', icon: SettingsOutlined, accentToken: 'purple'},
            {id: 'billing', icon: CreditCardOutlined, accentToken: 'green'},
        ];

        for (const {id, icon, accentToken} of expected) {
            const category = SETTINGS_CATEGORIES.find((entry) => entry.id === id);

            expect(category, `category ${id} exists`).toBeDefined();
            expect(category?.icon).toBe(icon);
            expect(category?.accentToken).toBe(accentToken);
        }
    });

    // ── MVP invariants ──
    //
    // Account, Security and General are SELF-SERVICE: every operator manages their
    // own profile, so there is nothing to gate and no placeholder to show.

    test('routes every card and gates only Billing', () => {
        expect(SETTINGS_CATEGORIES.map((category) => category.to)).toEqual([
            '/admin/settings/account',
            '/admin/settings/security',
            '/admin/settings/general',
            '/admin/settings/billing',
        ]);

        const gated = SETTINGS_CATEGORIES.filter((category) => category.gate !== undefined);

        expect(gated.map(({id}) => id)).toEqual(['billing']);
    });

    test('contains no coming-soon placeholder and no full-width strip', () => {
        const placeholders = SETTINGS_CATEGORIES.filter((category) => category.to === undefined);
        const fullWidth = SETTINGS_CATEGORIES.filter((category) => category.fullWidth);

        expect(placeholders).toHaveLength(0);
        expect(fullWidth).toHaveLength(0);
    });

    // The seven Tier-2 entries are preserved verbatim in the source but
    // COMMENTED OUT, so they must not appear in the runtime catalogue. Removing
    // one from the file entirely would defeat the single-uncomment path without
    // failing this suite — the source-preservation check lives in the module's
    // doc comment and `docs/settingsProgress.md` §4.
    test('excludes the seven preserved Tier-2 categories from the runtime catalogue', () => {
        const ids = new Set(SETTINGS_CATEGORIES.map((category) => category.id));

        for (const tierTwoId of TIER_2_IDS) {
            expect(ids.has(tierTwoId), `${tierTwoId} stays commented out`).toBe(false);
        }
    });
});
