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
import type {SettingsCategory} from '@modules/settings/types';

/**
 * The settings catalogue — ONE source of truth for the hub's DOM order and
 * copy. Every non-fullWidth entry renders as a half-width card where the
 * viewport allows (see SettingsPage's `twoCol` breakpoint) and the
 * subscription/billing entry is a full-width strip followed by the static
 * SecurityCard.
 *
 * `gate` semantics are fail-closed via `isSettingsGateSatisfied`; an absent
 * gate means "visible to every operator who can open the dashboard".
 */
export const SETTINGS_CATEGORIES: readonly SettingsCategory[] = [
    {
        id: 'venue',
        title: 'Venue',
        description: 'Manage venue information, location, opening hours and general settings.',
        meta: 'Address, contact, timezone, capacity',
        icon: Storefront,
        accentToken: 'blue',
        to: '/venues',
        // Route parity with the /venues guard: an owner holds the READ bit, an
        // org-assigned team member holds the venues.switch capability.
        gate: {
            kind: 'any',
            gates: [
                {resource: 'venues', action: PermissionAction.READ},
                {capability: 'venues.switch'},
            ],
        },
    },
    {
        id: 'reservations',
        title: 'Reservations',
        description: 'Configure booking rules, durations, limitations and reservation policies.',
        meta: 'Duration, limits, cancellations, policies',
        icon: CalendarMonth,
        accentToken: 'purple',
    },
    {
        id: 'operations',
        title: 'Operations',
        description: 'Manage tables, floor rules and daily operational preferences.',
        meta: 'Table status, turnover, assignments',
        icon: TableRestaurant,
        accentToken: 'green',
    },
    {
        id: 'team-access',
        title: 'Team & Access',
        description: 'Manage staff, roles, permissions and access control.',
        meta: 'Users, roles, permissions, invites',
        icon: People,
        accentToken: 'orange',
        to: '/admin/staff',
        gate: {kind: 'crud', resource: 'staff', action: PermissionAction.READ},
    },
    {
        id: 'notifications',
        title: 'Notifications',
        description: 'Configure alerts and notifications for reservations and operations.',
        meta: 'Email, SMS, push, in-app alerts',
        icon: Notifications,
        accentToken: 'purple',
    },
    {
        id: 'appearance',
        title: 'Appearance',
        description: 'Customize brand, logo and visual preferences.',
        meta: 'Logo, colors, display preferences',
        icon: Palette,
        accentToken: 'pink',
    },
    {
        id: 'general',
        title: 'General',
        description: 'Set language, timezone, currency and other general preferences.',
        meta: 'Language, timezone, currency, formats',
        icon: Settings,
        accentToken: 'blue',
    },
    {
        id: 'integrations',
        title: 'Integrations',
        description: 'Connect TableTune with third-party services and tools.',
        meta: 'Calendars, email, POS, webhooks',
        icon: LinkIcon,
        accentToken: 'cyan',
    },
    {
        id: 'subscription-billing',
        title: 'Subscription & Billing',
        description: 'View your plan, billing information and manage subscription.',
        meta: 'Plan details, billing, invoices, payments',
        icon: CreditCard,
        accentToken: 'gold',
        fullWidth: true,
    },
];
