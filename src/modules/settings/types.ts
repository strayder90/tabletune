import type {ComponentType} from 'react';
import type {SvgIconProps} from '@mui/material';

import type {CrudResourceKey} from '@/types/firestore';
import type {PermissionActionValue, PermissionExpression} from '@/utils/permission';

/**
 * Accent color vocabulary for the settings catalogue. Each token resolves to a
 * theme palette color inside the card components (never a hardcoded hex):
 * blue→accentBlue, purple→accentPurple, green→accentGreen, orange→accentOrange,
 * pink→roleHostess, cyan→info.main, gold→goldAccent.
 */
export type AccentToken = 'blue' | 'purple' | 'green' | 'orange' | 'pink' | 'cyan' | 'gold';

/**
 * Permission requirement for a settings category entry.
 *
 * Fail-closed semantics live in `settingsGates.ts` and mirror the drawer's
 * `isNavGateSatisfied` exactly: no gate → always visible, `!isReady` → hidden,
 * `'any'` → at least one element satisfied (empty denies).
 */
export type SettingsGate =
    | {kind: 'crud'; resource: CrudResourceKey; action: PermissionActionValue}
    | {kind: 'any'; gates: readonly PermissionExpression[]};

/** One entry of the settings catalogue (source of truth for the DOM order). */
export interface SettingsCategory {
    id: string;
    title: string;
    description: string;
    meta: string;
    icon: ComponentType<SvgIconProps>;
    accentToken: AccentToken;
    /** Navigation destination — absent means the entry is a coming-soon placeholder. */
    to?: string;
    /** Visibility requirement — absent means visible to every operator. */
    gate?: SettingsGate;
    /** Full-width strip card (subscription/billing), spanning all breakpoints. */
    fullWidth?: boolean;
}

export interface SettingsCardProps {
    title: string;
    description: string;
    meta: string;
    icon: ComponentType<SvgIconProps>;
    accentToken: AccentToken;
    /** Navigation destination. Present renders the navigable (link) variant;
     *  absent means the coming-soon placeholder variant (derived, never passed). */
    to?: string;
    /** Wide horizontal strip layout (subscription/billing). */
    wide?: boolean;
}
