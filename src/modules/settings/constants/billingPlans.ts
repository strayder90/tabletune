import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import LayersOutlined from '@mui/icons-material/LayersOutlined';
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined';

import type {BillingPlan} from '@modules/settings/types';

/**
 * What we sell: prices, limits and features in one place.
 *
 * The app shows the limits and compares them with the current use. It does not
 * enforce them yet, and nothing is locked by plan.
 */
export const BILLING_PLANS: readonly BillingPlan[] = [
    {
        id: 'basic',
        name: 'Basic',
        tagline: 'Everything one venue needs to run service.',
        monthlyPrice: 49,
        accentToken: 'blue',
        limits: {venues: 1, users: 12, floorPlans: 2},
        features: [
            'Events, reservations and wait list',
            'Scheduler for day-to-day restaurant service',
            'Live dashboard with table status',
            'Floor editor with up to two floors per plan',
            'Manager, Hostess and Staff roles',
            'Email support',
        ],
    },
    {
        id: 'pro',
        name: 'Pro',
        tagline: 'For growing teams and more than one venue.',
        monthlyPrice: 149,
        accentToken: 'purple',
        recommended: true,
        limits: {venues: 10, users: 100, floorPlans: 5},
        features: [
            'Everything in Basic',
            'Analytics and team performance reports',
            'Custom roles with your own permissions',
            'Floor plan export as image and PDF',
            'Priority email support',
        ],
    },
];

export const LIMIT_LABELS = {venues: 'Venues', users: 'Users', floorPlans: 'Floor plans'} as const;

export const LIMIT_ICONS = {venues: StorefrontOutlined, users: GroupsOutlined, floorPlans: LayersOutlined} as const;
