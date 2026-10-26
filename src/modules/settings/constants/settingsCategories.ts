import {LockOutlined, PersonOutlineOutlined, Settings} from '@mui/icons-material';

import type {SettingsCategory} from '@modules/settings/types';

/**
 * The settings catalogue — ONE source of truth for the hub's DOM order and copy.
 *
 * MVP scope (see `docs/settingsProgress.md`): the hub renders exactly the three
 * self-service surfaces that actually exist — Account, Security and General —
 * each of which is a navigable, UNGATED card (every operator manages their own
 * profile, so there is no permission to check). The remaining eight categories
 * are commented out below, verbatim and in their original order, so Tier 2 can
 * re-enable them with a single uncomment.
 *
 * `gate` semantics are fail-closed via `isSettingsGateSatisfied`; an absent gate
 * means "visible to every operator who can open the dashboard".
 *
 * The commented-out entries need the imports below (icons + `PermissionAction`),
 * so those are commented out too — an unused import is a lint failure.
 */
// Tier 2 icons: CalendarMonth, CreditCard, Link as LinkIcon, Notifications,
// Palette, People, Storefront, TableRestaurant.
// import {
//     CalendarMonth,
//     CreditCard,
//     Link as LinkIcon,
//     Notifications,
//     Palette,
//     People,
//     Storefront,
//     TableRestaurant,
// } from '@mui/icons-material';
// import {PermissionAction} from '@/utils/permission';

export const SETTINGS_CATEGORIES: readonly SettingsCategory[] = [
    {
        id: 'account',
        title: 'Account',
        description: 'Manage your personal details and view your account information.',
        meta: 'Name, phone, email, role, venues',
        icon: PersonOutlineOutlined,
        accentToken: 'purple',
        to: '/admin/settings/account',
    },
    {
        id: 'security',
        title: 'Security',
        description: 'Update your password and email address.',
        meta: 'Password, email, password reset',
        icon: LockOutlined,
        accentToken: 'orange',
        to: '/admin/settings/security',
    },
    {
        id: 'general',
        title: 'General',
        description: 'Set timezone, currency and date format preferences.',
        meta: 'Timezone, currency, date format',
        icon: Settings,
        accentToken: 'blue',
        to: '/admin/settings/general',
    },

    // ── Tier 2 — commented out (D4) so they can be re-enabled later. Each entry
    // is preserved verbatim; uncommenting one also needs its icon back in the
    // import list above (and `PermissionAction` for the gated ones).
    //
    // {
    //     id: 'venue',
    //     title: 'Venue',
    //     description: 'Manage venue information, location, opening hours and general settings.',
    //     meta: 'Address, contact, timezone, capacity',
    //     icon: Storefront,
    //     accentToken: 'blue',
    //     to: '/venues',
    //     // Route parity with the /venues guard: an owner holds the READ bit, an
    //     // org-assigned team member holds the venues.switch capability.
    //     gate: {
    //         kind: 'any',
    //         gates: [
    //             {resource: 'venues', action: PermissionAction.READ},
    //             {capability: 'venues.switch'},
    //         ],
    //     },
    // },
    // {
    //     id: 'reservations',
    //     title: 'Reservations',
    //     description: 'Configure booking rules, durations, limitations and reservation policies.',
    //     meta: 'Duration, limits, cancellations, policies',
    //     icon: CalendarMonth,
    //     accentToken: 'purple',
    // },
    // {
    //     id: 'operations',
    //     title: 'Operations',
    //     description: 'Manage tables, floor rules and daily operational preferences.',
    //     meta: 'Table status, turnover, assignments',
    //     icon: TableRestaurant,
    //     accentToken: 'green',
    // },
    // {
    //     id: 'team-access',
    //     title: 'Team & Access',
    //     description: 'Manage staff, roles, permissions and access control.',
    //     meta: 'Users, roles, permissions, invites',
    //     icon: People,
    //     accentToken: 'orange',
    //     to: '/admin/staff',
    //     gate: {kind: 'crud', resource: 'staff', action: PermissionAction.READ},
    // },
    // {
    //     id: 'notifications',
    //     title: 'Notifications',
    //     description: 'Configure alerts and notifications for reservations and operations.',
    //     meta: 'Email, SMS, push, in-app alerts',
    //     icon: Notifications,
    //     accentToken: 'purple',
    // },
    // {
    //     id: 'appearance',
    //     title: 'Appearance',
    //     description: 'Customize brand, logo and visual preferences.',
    //     meta: 'Logo, colors, display preferences',
    //     icon: Palette,
    //     accentToken: 'pink',
    // },
    // {
    //     id: 'integrations',
    //     title: 'Integrations',
    //     description: 'Connect TableTune with third-party services and tools.',
    //     meta: 'Calendars, email, POS, webhooks',
    //     icon: LinkIcon,
    //     accentToken: 'cyan',
    // },
    // {
    //     id: 'subscription-billing',
    //     title: 'Subscription & Billing',
    //     description: 'View your plan, billing information and manage subscription.',
    //     meta: 'Plan details, billing, invoices, payments',
    //     icon: CreditCard,
    //     accentToken: 'gold',
    //     fullWidth: true,
    // },
];
