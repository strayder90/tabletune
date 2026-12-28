import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import LayersOutlined from '@mui/icons-material/LayersOutlined';
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined';

import type {BillingPlan} from '@modules/settings/types';
import type {BillingPeriod} from '@/types/firestore';

const proLimits = {venues: 3, users: 50, floorPlans: 6};
const enterpriseLimits = {venues: 5, users: 80, floorPlans: 10};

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
        annualPrice: 529,
        accentToken: 'blue',
        limits: {venues: 1, users: 15, floorPlans: 2},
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
        tagline: 'For managers who need reports and control over staff access.',
        monthlyPrice: 139,
        annualPrice: 1499,
        accentToken: 'purple',
        recommended: true,
        limits: proLimits,
        features: [
            'Everything in Basic',
            'See booking trends by venue',
            'Review team performance reports',
            'Set custom roles and permissions',
            'Export floor plans as images or PDFs',
            'Priority email support',
        ],
    },
    {
        id: 'enterprise',
        name: 'Enterprise',
        tagline: 'For groups opening new venues and expanding their teams.',
        monthlyPrice: 199,
        annualPrice: 2149,
        accentToken: 'green',
        limits: enterpriseLimits,
        features: [
            'Everything in Pro, plus extra capacity',
            `Manage ${enterpriseLimits.venues - proLimits.venues} more venues under one plan`,
            `Add ${enterpriseLimits.users - proLimits.users} more staff accounts`,
            `Save ${enterpriseLimits.floorPlans - proLimits.floorPlans} more floor plans for service and events`,
        ],
    },
];

export const PERIOD_LABELS: Record<BillingPeriod, string> = {monthly: 'Monthly', annual: 'Annual'};

/** What every annual price above saves at least, compared with 12 months. */
export const ANNUAL_DISCOUNT = '10%';

export const LIMIT_LABELS = {venues: 'Venues', users: 'Users', floorPlans: 'Floor plans'} as const;

export const LIMIT_ICONS = {venues: StorefrontOutlined, users: GroupsOutlined, floorPlans: LayersOutlined} as const;
