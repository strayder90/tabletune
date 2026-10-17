import {describe, expect, test} from 'vitest';
import {
    CalendarMonth,
    CreditCard,
    Link as LinkIcon,
    Notifications,
    Palette,
    People,
    Settings,
    Storefront,
    TableRestaurant,
} from '@mui/icons-material';

import {PermissionAction} from '@/utils/permission';
import {SETTINGS_CATEGORIES} from '@modules/settings/constants/settingsCategories';
import type {AccentToken} from '@modules/settings/types';

describe('SETTINGS_CATEGORIES', () => {
    // The catalogue order is the DOM order — never re-sort without a UI change.
    test('exposes the nine categories in the exact hub order', () => {
        expect(SETTINGS_CATEGORIES.map((category) => category.id)).toEqual([
            'venue',
            'reservations',
            'operations',
            'team-access',
            'notifications',
            'appearance',
            'general',
            'integrations',
            'subscription-billing',
        ]);
    });

    test('carries the verbatim title, description and meta copy per card', () => {
        expect(SETTINGS_CATEGORIES[0]).toMatchObject({
            title: 'Venue',
            description: 'Manage venue information, location, opening hours and general settings.',
            meta: 'Address, contact, timezone, capacity',
        });
        expect(SETTINGS_CATEGORIES[1]).toMatchObject({
            title: 'Reservations',
            description: 'Configure booking rules, durations, limitations and reservation policies.',
            meta: 'Duration, limits, cancellations, policies',
        });
        expect(SETTINGS_CATEGORIES[2]).toMatchObject({
            title: 'Operations',
            description: 'Manage tables, floor rules and daily operational preferences.',
            meta: 'Table status, turnover, assignments',
        });
        expect(SETTINGS_CATEGORIES[3]).toMatchObject({
            title: 'Team & Access',
            description: 'Manage staff, roles, permissions and access control.',
            meta: 'Users, roles, permissions, invites',
        });
        expect(SETTINGS_CATEGORIES[4]).toMatchObject({
            title: 'Notifications',
            description: 'Configure alerts and notifications for reservations and operations.',
            meta: 'Email, SMS, push, in-app alerts',
        });
        expect(SETTINGS_CATEGORIES[5]).toMatchObject({
            title: 'Appearance',
            description: 'Customize brand, logo and visual preferences.',
            meta: 'Logo, colors, display preferences',
        });
        expect(SETTINGS_CATEGORIES[6]).toMatchObject({
            title: 'General',
            description: 'Set language, timezone, currency and other general preferences.',
            meta: 'Language, timezone, currency, formats',
        });
        expect(SETTINGS_CATEGORIES[7]).toMatchObject({
            title: 'Integrations',
            description: 'Connect TableTune with third-party services and tools.',
            meta: 'Calendars, email, POS, webhooks',
        });
        expect(SETTINGS_CATEGORIES[8]).toMatchObject({
            title: 'Subscription & Billing',
            description: 'View your plan, billing information and manage subscription.',
            meta: 'Plan details, billing, invoices, payments',
        });
    });

    test('maps each card to its catalogue icon and accent token', () => {
        const expected: ReadonlyArray<{id: string; icon: typeof Storefront; accentToken: AccentToken}> = [
            {id: 'venue', icon: Storefront, accentToken: 'blue'},
            {id: 'reservations', icon: CalendarMonth, accentToken: 'purple'},
            {id: 'operations', icon: TableRestaurant, accentToken: 'green'},
            {id: 'team-access', icon: People, accentToken: 'orange'},
            {id: 'notifications', icon: Notifications, accentToken: 'purple'},
            {id: 'appearance', icon: Palette, accentToken: 'pink'},
            {id: 'general', icon: Settings, accentToken: 'blue'},
            {id: 'integrations', icon: LinkIcon, accentToken: 'cyan'},
            {id: 'subscription-billing', icon: CreditCard, accentToken: 'gold'},
        ];

        for (const {id, icon, accentToken} of expected) {
            const category = SETTINGS_CATEGORIES.find((entry) => entry.id === id);

            expect(category, `category ${id} exists`).toBeDefined();
            expect(category?.icon).toBe(icon);
            expect(category?.accentToken).toBe(accentToken);
        }
    });

    test('routes exactly two destinations and gates exactly those two', () => {
        // Venue → the /venues switcher (owner READ bit OR venues.switch)
        expect(SETTINGS_CATEGORIES[0].to).toBe('/venues');
        expect(SETTINGS_CATEGORIES[0].gate).toEqual({
            kind: 'any',
            gates: [
                {resource: 'venues', action: PermissionAction.READ},
                {capability: 'venues.switch'},
            ],
        });

        // Team & Access → the staff-admin surface, gated on the staff READ bit
        expect(SETTINGS_CATEGORIES[3].to).toBe('/admin/staff');
        expect(SETTINGS_CATEGORIES[3].gate).toEqual({kind: 'crud', resource: 'staff', action: PermissionAction.READ});

        // All other entries are coming-soon placeholders (no destination, no gate)
        const routed = SETTINGS_CATEGORIES.filter((category) => category.to !== undefined);
        const gated = SETTINGS_CATEGORIES.filter((category) => category.gate !== undefined);

        expect(routed).toHaveLength(2);
        expect(gated).toHaveLength(2);
        expect(gated.map((category) => category.id).sort()).toEqual(['team-access', 'venue']);
    });

    test('marks only the subscription/billing entry full-width', () => {
        const fullWidth = SETTINGS_CATEGORIES.filter((category) => category.fullWidth);

        expect(fullWidth).toHaveLength(1);
        expect(fullWidth[0].id).toBe('subscription-billing');
    });

    // Coming-soon is derived from the ABSENCE of `to` — the invariant that
    // must hold is: no entry is both navigable and a placeholder.
    test('never pairs a destination with the coming-soon placeholder', () => {
        const routed = SETTINGS_CATEGORIES.filter((category) => category.to !== undefined);

        // A routed card must be navigable (no comingSoon), a placeholder must
        // have no `to` — every entry satisfies exactly one side.
        expect(routed).toHaveLength(2);

        for (const category of routed) {
            expect(category.fullWidth).not.toBe(true);
        }

        // Exactly one fullWidth strip, and it is a placeholder (no `to`).
        expect(SETTINGS_CATEGORIES.find((category) => category.fullWidth)?.to).toBeUndefined();
    });
});