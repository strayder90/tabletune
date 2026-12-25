import CreditCardOutlined from '@mui/icons-material/CreditCardOutlined';
import GppGoodOutlined from '@mui/icons-material/GppGoodOutlined';
import LanguageOutlined from '@mui/icons-material/LanguageOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import PersonOutlineOutlined from '@mui/icons-material/PersonOutlineOutlined';
import ReceiptLongOutlined from '@mui/icons-material/ReceiptLongOutlined';
import SellOutlined from '@mui/icons-material/SellOutlined';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';

import type {SettingsCategory} from '@modules/settings/types';

/**
 * The settings catalogue — ONE source of truth for the hub's DOM order and copy.
 *
 * Account, Security and General are UNGATED (every operator manages their own
 * profile). Billing is for the owner, who pays. The remaining seven categories
 * are commented out below, verbatim and in their original order, so Tier 2 can
 * re-enable them with a single uncomment.
 *
 * `gate` semantics are fail-closed via `isSettingsGateSatisfied`; an absent gate
 * means "visible to every operator who can open the dashboard".
 *
 * The commented-out entries need the imports below (icons + `PermissionAction`),
 * so those are commented out too — an unused import is a lint failure.
 */
// Tier 2 icons: CalendarMonth, Link as LinkIcon, Notifications,
// Palette, People, Storefront, TableRestaurant.
// import {
//     CalendarMonth,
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
        metaIcon: SellOutlined,
        icon: PersonOutlineOutlined,
        accentToken: 'blue',
        to: '/admin/settings/account',
    },
    {
        id: 'security',
        title: 'Security',
        description: 'Update your password and email address.',
        meta: 'Password, email, password reset',
        metaIcon: GppGoodOutlined,
        icon: LockOutlined,
        accentToken: 'orange',
        to: '/admin/settings/security',
    },
    {
        id: 'general',
        title: 'General',
        description: 'Set timezone, currency and date format preferences.',
        meta: 'Timezone, currency, date format',
        metaIcon: LanguageOutlined,
        icon: SettingsOutlined,
        accentToken: 'purple',
        to: '/admin/settings/general',
    },
    {
        id: 'billing',
        title: 'Billing',
        description: 'Compare plans, subscribe and see what you use now.',
        meta: 'Plan, payment, usage',
        metaIcon: ReceiptLongOutlined,
        icon: CreditCardOutlined,
        accentToken: 'green',
        to: '/admin/settings/billing',
        // Route parity: only an owner passes both, because nobody else has this level.
        gate: {kind: 'any', gates: [{capability: 'roles.manage', roles: ['venue_owner']}]},
    },

    // ── Tier 2 — commented out (D4) so they can be re-enabled later. Each entry
    // is preserved verbatim; uncommenting one also needs a `metaIcon` and its icon back in the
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
    //     // Route parity with the /venues guard: venues READ bit (venue-switch capability retired).
    //     gate: {kind: 'crud', resource: 'venues', action: PermissionAction.READ},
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
];
