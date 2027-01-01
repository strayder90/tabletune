import type {BaseSyntheticEvent, ComponentType, ReactNode} from 'react';
import type {Control, FieldErrors, FieldValues, UseFormHandleSubmit, UseFormRegister} from 'react-hook-form';
import type {SvgIconProps} from '@mui/material';

import type {AppUser, BillingPeriod, CrudResourceKey, Organization, PlanId} from '@/types/firestore';
import type {PermissionActionValue, PermissionExpression} from '@/utils/permission';
import type {AccountFormValues} from '@modules/settings/forms/accountSchema';
import type {ChangePasswordFormValues} from '@modules/settings/forms/changePasswordSchema';
import type {GeneralPreferencesFormValues} from '@modules/settings/forms/generalPreferencesSchema';
import type {ShownError} from '@utils/errors/types';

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
    /** Small icon in front of `meta`. */
    metaIcon: ComponentType<SvgIconProps>;
    icon: ComponentType<SvgIconProps>;
    accentToken: AccentToken;
    /** Navigation destination — absent means the entry is a coming-soon placeholder. */
    to?: string;
    /** Visibility requirement — absent means visible to every operator. */
    gate?: SettingsGate;
    /** Full-width card, spanning all breakpoints. */
    fullWidth?: boolean;
}

export interface SettingsCardProps {
    title: string;
    description: string;
    meta: string;
    /** Small icon in front of `meta`. */
    metaIcon: ComponentType<SvgIconProps>;
    icon: ComponentType<SvgIconProps>;
    accentToken: AccentToken;
    /** Navigation destination. Present renders the navigable (link) variant;
     *  absent means the coming-soon placeholder variant (derived, never passed). */
    to?: string;
}

/**
 * One selectable value/label pair of a preference allow-list.
 *
 * `TValue` is the literal union the list must cover exhaustively — the option
 * arrays in `constants/preferencesOptions.ts` and the membership check in
 * `resolveUserPreferences` are typed against the same union, so an unknown
 * stored value can never reach a select.
 */
export interface PreferenceOption<TValue extends string> {
    value: TValue;
    label: string;
}

/**
 * Where an auth failure belongs in a change-password / change-email form.
 *
 * `field: null` means the failure is not attributable to one input — the caller
 * renders the message at form level (a top-level `Alert`).
 */
export interface AuthFieldError {
    field: 'currentPassword' | 'newPassword' | 'email' | null;
    message: string;
}

// ── Component props ──

/** A settings section with a gradient border and an icon beside its heading. */
export interface SettingsPanelProps {
    title: string;
    helper: string;
    Icon: ComponentType<SvgIconProps>;
    /** In red, for what cannot be undone. */
    danger?: boolean;
    children: ReactNode;
}

/** One read-only label/value pair of the Account overview card. */
export interface OverviewRowProps {
    label: string;
    Icon: ComponentType<SvgIconProps>;
    value: string;
    /** Adds a divider above the row — used between adjacent rows, never after the last one. */
    divided?: boolean;
}

/** The editable profile slice (first name / last name / phone) of the Account page. */
export interface AccountProfileFormProps {
    user: AppUser;
}

/**
 * The read-only Account rows — email, role, organization and assigned venues.
 *
 * `organizationName` and `venueNames` are resolved by the page (the user
 * document stores ids only), so this component stays pure.
 */
export interface AccountOverviewCardProps {
    user: AppUser;
    /** Set when the owner gave this person a role of their own making. */
    customRoleName?: string;
    organizationName?: string | null;
    venueNames?: readonly string[];
}

/** The searchable timezone field of the General page. */
export interface TimezonePreferenceProps {
    value: string;
    onChange: (zone: string) => void;
    disabled: boolean;
    errorMessage?: string;
}

/** The stored-only preferences surface (timezone / currency / date format). */
export interface GeneralPreferencesFormProps {
    user: AppUser;
}

// ── Form hook state ──

/**
 * Shared submit surface of a settings form hook.
 *
 * `TValues` is the schema-derived form shape. `onSubmit` is React Hook Form's
 * submit adapter, so binding it to `<form onSubmit={onSubmit}>` validates before
 * the mutation runs. `isSaved` flips true only after a submit settled WITHOUT a
 * failure, and `submitError` carries the failure message for a form-level alert.
 */
export interface SettingsFormSubmission<TValues extends FieldValues> {
    register: UseFormRegister<TValues>;
    handleSubmit: UseFormHandleSubmit<TValues>;
    errors: FieldErrors<TValues>;
    onSubmit: (event?: BaseSyntheticEvent) => Promise<void>;
    isPending: boolean;
    /** The last failed submit, or `null`. */
    submitError: ShownError | null;
    /** True once a submit settled successfully (cleared when the next one starts). */
    isSaved: boolean;
}

/**
 * Submit surface of the account-security hooks (password).
 *
 * `authFieldError` additionally attributes an auth failure to the input the user
 * must fix (`null` while there is no failure, so the caller can render field
 * errors without re-deriving them).
 */
export interface SecurityFormSubmission<TValues extends FieldValues> extends SettingsFormSubmission<TValues> {
    authFieldError: AuthFieldError | null;
}

/** Account/Profile form surface — adds a local, write-free reset to the shared submit contract. */
export interface AccountFormState extends SettingsFormSubmission<AccountFormValues> {
    /** Restores the currently rendered profile values and clears errors/results. No mutation, no navigation. */
    resetForm: () => void;
}

export interface ChangePasswordFormState extends SecurityFormSubmission<ChangePasswordFormValues> {
    /** Empties every field and clears all messages. */
    clearForm: () => void;
}

/**
 * Submit surface of the General/Preferences hook.
 *
 * Adds `control` on top of the shared surface: the three preference controls
 * are MUI `Select`s, which are CONTROLLED components — the project wires them
 * through React Hook Form's `Controller` (see `ReservationFormDialog`), never
 * through `register`'s uncontrolled ref.
 */
export interface GeneralPreferencesFormState extends SettingsFormSubmission<GeneralPreferencesFormValues> {
    control: Control<GeneralPreferencesFormValues>;
    /** Selects the default preferences without storing them. */
    resetToDefaults: () => void;
}

// ── Billing ──

export type PlanLimit = 'venues' | 'users' | 'floorPlans';

export interface BillingPlan {
    id: PlanId;
    name: string;
    tagline: string;
    /** In euros, like the annual one. */
    monthlyPrice: number;
    /** For 12 months, paid at once. */
    annualPrice: number;
    accentToken: AccentToken;
    recommended?: boolean;
    limits: Record<PlanLimit, number>;
    features: readonly string[];
}

/** What the organization uses now. Undefined while a number is not known. */
export type PlanUsage = Record<PlanLimit, number | undefined>;

export interface PlanCardProps {
    plan: BillingPlan;
    period: BillingPeriod;
    /** Only where a plan is compared before it is requested. */
    selected?: boolean;
    /** Waits for an answer, so it can't be chosen again. */
    isRequested?: boolean;
    onSelect: () => void;
}

export interface PaymentSectionProps {
    plan: BillingPlan;
    period: BillingPeriod;
    usage: PlanUsage;
    organization: Organization | null;
}

export interface CurrentBillingProps {
    organization: Organization | null;
    /** The plan that the use is compared with. */
    plan: BillingPlan;
    usage: PlanUsage;
}
