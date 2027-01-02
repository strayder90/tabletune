// ── Union Types ──

export type VenueType = 'nightclub' | 'restaurant' | 'catering' | 'bar' | 'lounge' | 'other';

export type TableShape = 'round' | 'square' | 'rectangle' | 'vip_booth';

/** free → reserved → occupied → free (ADR-009) */
export type TableStatus = 'free' | 'reserved' | 'occupied';

export type ServiceWeekday = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday';
/** Local wall-clock hours. A closing time at or before opening ends on the following day. */
export interface ServicePeriod {
    opens: string;
    closes: string;
}
export type VenueServiceHours = Record<ServiceWeekday, ServicePeriod[]> & {
    dateOverrides?: Record<string, ServicePeriod[]>;
    closed?: boolean;
};


// ── Interfaces ──

export type PlanId = 'basic' | 'pro' | 'enterprise';

export type BillingPeriod = 'monthly' | 'annual';

/**
 * A customer. Its id is the login id of its main owner. Whether it may use the app right now, or its trial has ended,
 * follows from these fields and the clock: ask `getOrganizationAccess()`.
 */
export interface Organization {
    id: string;
    name: string;
    /** Unique short name, the part of the team logins after the @. */
    slug: string;
    /** `active` has a plan and no end date. */
    status: 'trial' | 'active';
    ownerId: string;
    trialDays: number;
    /** The first login of the owner. Until then the free days have not begun. */
    trialStartedAt: string | null;
    /** Set while TableTune has turned the organization off. */
    pausedAt: string | null;
    plan: PlanId | null;
    /** Monthly when missing. While a request waits, it is the period of the requested plan. */
    billingPeriod?: BillingPeriod | null;
    /** The plan the owner chose and that waits for an answer. */
    requestedPlan: PlanId | null;
    planRequestedAt: string | null;
    /** Where the owner wants the payment details, and what they wrote. Both stay after the answer, until the next request. */
    planContact?: string | null;
    planMessage?: string | null;
    /** Set while the owner wants the organization deleted. TableTune does it by hand, see `getDeletionWindow`. Missing if never asked. */
    deletionRequestedAt?: string | null;
    deletionReason?: string | null;
    /** When the form on the website was sent. */
    requestedAt: string | null;
    /** When the admin marked the welcome message as sent. Missing until then. */
    welcomeSentAt?: string | null;
    createdBy: string;
    createdAt: string;
    updatedAt: string;
}

/** What the owner sends along with the plan they ask for. */
export interface RequestPlanInput {
    plan: PlanId;
    period: BillingPeriod;
    contact: string;
    message: string | null;
}

/** Money that reached TableTune, written down by its admin. The app moves no money. */
export interface Payment {
    id: string;
    plan: PlanId | null;
    /** In euros. */
    amount: number;
    /** How many months it covers. */
    months: number;
    paidAt: string;
    paidUntil: string;
    note: string | null;
}

/** All payments of a customer. Its id is the id of the organization, and it stays when the organization is deleted. */
export interface CustomerPayments {
    id: string;
    organizationName: string;
    entries: Payment[];
}

/** What the payments of all customers come to, in one document, so that nobody has to read them all for it. */
export interface PaymentSummary {
    /** The end of the last paid period, by organization. Whoever is missing never paid. */
    paidUntilByCustomer: Record<string, string>;
    /** What came in, in cents, by quarters of an hour since 1970. */
    centsByQuarter: Record<string, number>;
}

/** Somebody who asked for an account with the form on the website. */
export interface RegistrationRequest {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    organization: string;
    status: 'pending' | 'approved' | 'declined';
    environment: 'production' | 'staging';
    createdAt: string;
}

export type SupportTopic = 'problem' | 'question' | 'idea';

/** What somebody who uses the app wrote to TableTune with the form under Contact Support. */
export interface SupportMessage {
    id: string;
    topic: SupportTopic;
    text: string;
    /** Email or phone number for the answer. The login of a team member is no real mailbox. */
    contact: string;
    senderId: string;
    senderName: string;
    /** The login as Firebase knows it. Show it with `toShownLogin()`. */
    account: string;
    role: UserRole;
    organizationId: string | null;
    venueName: string | null;
    /** The page that was open before Contact Support. */
    page: string | null;
    device: string;
    appVersion: string | null;
    status: 'new' | 'done';
    createdAt: string;
}

/** Who sends it is added by the service, because the rules compare that with the account. */
export type CreateSupportMessageInput = Pick<SupportMessage, 'topic' | 'text' | 'contact' | 'venueName' | 'page' | 'device' | 'appVersion'>;

export interface Venue {
    defaultFloorCount?: 1 | 2;
    id: string;
    organizationId: string;
    name: string;
    type: VenueType;
    address: string;
    ownerId: string;
    active: boolean;
    dayToDayBusiness?: boolean;
    timeZone?: string;
    serviceHours?: VenueServiceHours;
    createdAt: string;
    updatedAt: string;
}

export interface Table {
    level?: 1 | 2;
    /** Explicit round-table size. Older layouts derive it from capacity. */
    diameter?: number | null;
    id: string;
    venueId: string;
    floorMapId: string | null;
    label: string;
    capacity: number;
    shape: TableShape;
    positionX: number | null;
    positionY: number | null;
    width: number | null;
    height: number | null;
    rotation: number | null;
    createdAt: string;
    updatedAt: string;
}

export interface FloorMap {
    secondLevel?: FloorLevelLayout;
    id: string;
    venueId: string;
    organizationId: string;
    name: string;
    activeMap: boolean;
    canvasWidth: number;
    canvasHeight: number;
    gridStep: number;
    backgroundColor: string;
    createdAt: string;
    updatedAt: string | null;
    createdBy?: string;
    structureElements?: StructureElement[];
    decorElements?: DecorElement[];
    /** Back to front. Unlisted objects follow in their original order. */
    objectOrder?: string[];
    objectGroups?: ObjectGroup[];
    /** Tables that cannot be moved, resized or deleted in the editor. Other elements carry their own lock. */
    lockedTableIds?: string[];
}

/** Floor objects that are selected and moved together, by `objectOrder` key. */
export interface ObjectGroup {
    id: string;
    keys: string[];
}

export type StructureType = 'wall' | 'door' | 'window' | 'column' | 'divider' | 'stairs' | 'entrance' | 'exit';

export const SHAPE_TYPES = ['shapeRectangle', 'shapeCircle', 'shapeLine', 'shapeArrow', 'shapePolygon', 'shapeText', 'shapeDirection'] as const;
export type ShapeType = typeof SHAPE_TYPES[number];

export interface ShapeStyle {
    fill?: string;
    stroke?: string;
    strokeWidth?: number;
    opacity?: number;
    cornerRadius?: number;
    fontSize?: number;
    fontWeight?: 400 | 500 | 600 | 700;
    textAlign?: 'left' | 'center' | 'right';
}

export const DECOR_TYPES = [
    'chair', 'sofa', 'lSofa', 'uSofa', 'barStool', 'highTable',
    'straightBar', 'lBar', 'circularBar', 'djBooth', 'danceFloor', 'stage', 'reception',
    'kitchen', 'restrooms', 'cloakroom', 'storage', 'plant', 'palmTree', 'swimmingPool', 'sunbed', 'parasol', 'cabana',
    'office', 'ropeDivider', 'smokingArea', 'elevator', 'outdoorTerrace', 'serviceStation', 'vipArea', 'zone', ...SHAPE_TYPES,
] as const;
export type DecorType = typeof DECOR_TYPES[number];

/** Decorative objects are independent of reservable tables and their generated seats. */
export interface DecorElement {
    id: string;
    type: DecorType;
    name?: string;
    style?: ShapeStyle;
    /** Polygon vertices in local coordinates, expressed as percentages of the bounding box. */
    points?: number[];
    zone?: {tableIds: string[]; color: string; visible: boolean;
        labelPosition?: 'top-left' | 'top-center' | 'top-right' | 'center'; boundsMode?: 'drawn'};
    x: number;
    y: number;
    width: number;
    height: number;
    rotation: number;
    locked: boolean;
}

/** Structure geometry is local to a floor and never carries reservation state. */
export interface StructureElement {
    id: string;
    type: StructureType;
    x: number;
    y: number;
    width: number;
    height: number;
    rotation: number;
    color: string;
    locked: boolean;
    layer: number;
    wallId?: string;
    /** Doors only: the end of the door that is hinged. Left when missing. */
    hinge?: 'left' | 'right';
    /** Doors only: which side of the wall the door opens to, before rotation. Up when missing. */
    swing?: 'up' | 'down';
}

// ── Input Types ──

/** What is decided when a request is approved. */
export interface ApproveRequestInput {
    organizationName: string;
    slug: string;
    ownerEmail: string;
}

export type UpdateOrganizationInput = Partial<Pick<Organization, 'name' | 'status' | 'trialDays' | 'plan' | 'billingPeriod' | 'requestedPlan'>>
    & {pausedAt?: null; planRequestedAt?: null};

export interface CreateVenueInput {
    defaultFloorCount?: 1 | 2;
    organizationId: string;
    name: string;
    type: VenueType;
    address: string;
    ownerId: string;
    active: boolean;
    dayToDayBusiness?: boolean;
    timeZone?: string;
    serviceHours?: VenueServiceHours;
}

export interface UpdateVenueInput {
    defaultFloorCount?: 1 | 2;
    name?: string;
    type?: VenueType;
    address?: string;
    active?: boolean;
    dayToDayBusiness?: boolean;
    timeZone?: string;
    serviceHours?: VenueServiceHours;
}

export interface CreateTableInput {
    level?: 1 | 2;
    /** Explicit round-table size. Older layouts derive it from capacity. */
    diameter?: number | null;
    venueId: string;
    floorMapId?: string | null;
    label: string;
    capacity: number;
    shape: TableShape;
    positionX?: number | null;
    positionY?: number | null;
    width?: number | null;
    height?: number | null;
    rotation?: number | null;
}

export interface UpdateTableInput {
    /** Explicit round-table size. Older layouts derive it from capacity. */
    diameter?: number | null;
    floorMapId?: string | null;
    label?: string;
    capacity?: number;
    shape?: TableShape;
    positionX?: number | null;
    positionY?: number | null;
    width?: number | null;
    height?: number | null;
    rotation?: number | null;
}

export interface CreateFloorMapInput {
    secondLevel?: FloorLevelLayout;
    venueId: string;
    organizationId: string;
    name: string;
    activeMap?: boolean;
    canvasWidth: number;
    canvasHeight: number;
    gridStep: number;
    backgroundColor?: string;
    createdBy?: string;
    structureElements?: StructureElement[];
    decorElements?: DecorElement[];
    objectOrder?: string[];
    objectGroups?: ObjectGroup[];
    lockedTableIds?: string[];
}

export interface UpdateFloorMapInput {
    secondLevel?: FloorLevelLayout;
    name?: string;
    activeMap?: boolean;
    canvasWidth?: number;
    canvasHeight?: number;
    gridStep?: number;
    backgroundColor?: string;
    structureElements?: StructureElement[];
    decorElements?: DecorElement[];
    objectOrder?: string[];
    objectGroups?: ObjectGroup[];
    lockedTableIds?: string[];
}

// ── User Types ──
export type FloorLevelLayout = Pick<FloorMap, 'canvasWidth' | 'canvasHeight' | 'gridStep' | 'backgroundColor' |
    'structureElements' | 'decorElements' | 'objectOrder' | 'objectGroups' | 'lockedTableIds'>;

export type UserRole = 'super_admin' | 'venue_owner' | 'manager' | 'hostess' | 'staff';

/** ISO-4217 currency values accepted by the profile preferences form (allow-list). */
export type CurrencyValue =
    | 'USD' | 'EUR' | 'GBP' | 'AED' | 'CAD' | 'AUD' | 'BRL' | 'INR' | 'JPY' | 'SAR';

/** Date-format patterns accepted by the profile preferences form (allow-list). */
export type DateFormatValue =
    | 'MMM D, YYYY' | 'D MMM YYYY' | 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD';

/**
 * Stored-only display preferences on the user profile.
 *
 * MVP persists all three; none is applied globally yet — see
 * `docs/settingsProgress.md` §6. Every field is optional and an absent (or
 * unrecognised) value resolves to `DEFAULT_USER_PREFERENCES` at render time.
 */
export interface UserPreferences {
    /** IANA name, picked from the same list as a venue's timezone. */
    timezone?: string;
    currency?: CurrencyValue;
    dateFormat?: DateFormatValue;
}

export interface AppUser {
    id: string;
    organizationId: string;
    firstName: string;
    lastName: string;
    email: string;
    /** Canonical account/staff contact number — always present, `null` when not supplied. */
    phoneNumber: string | null;
    role: UserRole;
    venueIds: string[];
    isActive: boolean;
    /** Stored-only display preferences — never an authorization signal. */
    preferences?: UserPreferences;
    createdAt: string;
    updatedAt: string;
    createdBy: string | null;
    updatedBy: string | null;
    /** Custom role assignment (roles collection). Optional — system roles use `role`. */
    roleId?: string;
}

// ── Roles & Permissions Types ──

/**
 * Permission display groups — drive grouping in the role form and the
 * role comparison.
 */
export type PermissionGroupId = 'dashboard' | 'venue' | 'floors' | 'tables' | 'operations' | 'reservations' | 'schedule' | 'staff' | 'administration';

/** CRUD resources represented by a per-role 4-bit permission mask. `schedule` covers reservations changed in the Scheduler. */
export type CrudResourceKey = 'venues' | 'floors' | 'tables' | 'events' | 'reservations' | 'schedule' | 'staff';

/** Individual boolean capability flags — NOT CRUD resources. */
export type CapabilityKey =
    | 'dashboard.view'
    | 'activityLogs.view'
    | 'floorPreview.view'
    | 'analytics.view'
    | 'roles.manage';

/** CRUD resource → 4-bit mask. An absent key reads as 0 (no access). */
export type CrudPermissionMap = Partial<Record<CrudResourceKey, number>>;

/** Capability flag → enabled state. An absent key reads as false. */
export type CapabilityMap = Partial<Record<CapabilityKey, boolean>>;

/**
 * Default organization-owned role kinds. Manager / Hostess / Staff exist as
 * per-organization role documents (seeded when an organization is
 * initialized) — NEVER as global system roles. `role.name` is a label and is
 * never an authorization signal; `kind` only marks which seeded default a
 * document is (badges/stats), not what it may do.
 */
export type RoleKind = 'manager' | 'hostess' | 'staff';

/** Catalog definition kinds: a CRUD resource mask or a boolean capability. */
export type PermissionKind = 'crud' | 'capability';

export interface PermissionDefinition {
    id: string;
    name: string;
    description: string;
    groupId: PermissionGroupId;
    groupLabel: string;
    type: PermissionKind;
    /** Present on `type: 'crud'` defs — the role `permissions` key this covers. */
    resource?: CrudResourceKey;
    /** Present on `type: 'capability'` defs — the role `capabilities` key this covers. */
    capability?: CapabilityKey;
    /** CRUD action bits exposed for this resource (all four on crud defs). */
    actions?: readonly number[];
}

export interface Permission {
    id: string;
    name: string;
    description: string;
    groupId: PermissionGroupId;
    groupLabel: string;
    type: PermissionKind;
    resource?: CrudResourceKey;
    capability?: CapabilityKey;
    actions?: number[];
    createdAt: string;
    updatedAt: string;
}

export interface PermissionGroup {
    id: PermissionGroupId;
    label: string;
}

export interface Role {
    id: string;
    name: string;
    description: string;
    /**
     * CRUD resource → 4-bit mask (`src/utils/permission.ts` bit semantics).
     * Absent keys mean 0 (no access) — masks are the ONLY authorization
     * signal for per-resource actions.
     */
    permissions: CrudPermissionMap;
    /** Capability flag → enabled. Absent keys mean false. */
    capabilities: CapabilityMap;
    organizationId: string | null;
    /**
     * Marks the seeded per-organization default roles (Manager / Hostess /
     * Staff). Display-only.
     */
    kind?: RoleKind;
    createdAt: string;
    updatedAt: string;
    createdBy: string | null;
    updatedBy: string | null;
}

export interface RoleDefinition {
    kind: RoleKind;
    name: string;
    description: string;
    permissions: CrudPermissionMap;
    capabilities: CapabilityMap;
}

/** A custom role: unlike the seeded defaults it has no `kind`. */
export interface CreateRoleInput {
    name: string;
    description: string;
    permissions: CrudPermissionMap;
    capabilities: CapabilityMap;
    organizationId: string;
    createdBy: string | null;
}

export interface UpdateRoleInput {
    name?: string;
    description?: string;
    permissions?: CrudPermissionMap;
    capabilities?: CapabilityMap;
    updatedBy?: string;
}

export interface CreatePermissionInput {
    name: string;
    description: string;
    groupId: PermissionGroupId;
    groupLabel: string;
}

export interface CreateAppUserInput {
    organizationId: string;
    firstName: string;
    lastName: string;
    email: string;
    phoneNumber?: string | null;
    role: UserRole;
    venueIds?: string[];
    /**
     * Organization-owned role assignment (roles collection). The referenced
     * role MUST belong to `organizationId` — enforced by the security rules.
     */
    roleId?: string;
    isActive?: boolean;
    createdBy?: string;
}

export interface UpdateAppUserInput {
    firstName?: string;
    lastName?: string;
    email?: string;
    /** Canonical account/staff contact number; blank or invalid input is stored as `null`. */
    phoneNumber?: string | null;
    role?: UserRole;
    venueIds?: string[];
    /** Stored-only display preferences (self-service, on the user's own doc). */
    preferences?: UserPreferences;
    /**
     * Organization-owned role assignment. The referenced role MUST belong to
     * the user's own organization — enforced by the security rules; changing
     * it is an org-admin operation (never self-service).
     */
    roleId?: string;
    isActive?: boolean;
    updatedBy?: string;
}

// ── Event / Reservation / Guest Types ──

export type EventStatus = 'draft' | 'confirmed' | 'completed' | 'cancelled';
export type EventVisibility = 'public' | 'private' | 'invite-only';
export type ReservationStatus = 'pending' | 'confirmed' | 'arrived' | 'checked_in' | 'cancelled' | 'no_show' | 'completed' | 'waiting';
export type GuestTag = 'VIP' | 'Influencer' | 'Regular' | 'High Spender';
export type ReservationTag = 'Birthday' | 'VIP' | 'Bachelor Party' | 'Celebration' | 'Blacklisted' | 'Special Request' | 'Walk-in' | 'High Spender' | 'Regular' | 'Influencer';
export type ActivityEntityType = 'organization' | 'venue' | 'floorMap' | 'event' | 'reservation' | 'guest';

export interface Event {
    id: string;
    organizationId: string;
    venueId: string;
    name: string;
    description: string;
    startDate: string;
    endDate: string;
    floorMapSnapshotId: string | null;
    floorMapName?: string;
    status: EventStatus;
    category?: string;
    visibility?: EventVisibility;
    /** Missing on events saved before the field existed; treat it as 0. */
    entryPrice?: number;
    contactEmail?: string;
    contactPhone?: string;
    externalUrl?: string;
    tags?: string[];
    coverImageUrl?: string;
    /** Left over from switching events on by hand. An event now runs by its own times (see `utils/operations`). */
    isActive?: boolean;
    createdAt: string;
    updatedAt: string;
}

/**
 * Immutable snapshot — created once when an Event is created.
 * Never modified after creation. Stores a copy of the FloorMap
 * canvas configuration at the time of event creation.
 */
export interface EventFloorMap {
    id: string;
    eventId: string;
    venueId: string;
    organizationId: string;
    originalFloorMapId: string;
    originalFloorMapVersion: number;
    canvasData: string;  // JSON-serialized floor map data
    createdAt: string;
}

/**
 * One event that references a floor map, surfaced when deletion is blocked.
 *
 * `referenceType` distinguishes legacy direct references (`events.floorMapSnapshotId`)
 * from immutable snapshot references (`eventFloorMaps.originalFloorMapId`).
 * `isOrphan` marks snapshot references whose owning event document genuinely does
 * not exist (deleted). `unreadable` marks snapshot references whose event doc
 * could not be read due to a transient or permission error.
 */
export interface FloorMapUsageEvent {
    eventId: string;
    eventName: string;
    referenceType: 'direct' | 'snapshot';
    isOrphan: boolean;
    /** True when the event doc exists but could not be read (transient/permission error). */
    unreadable?: boolean;
}

export interface GuestName {
    firstName: string;
    lastName: string;
}

/** Who a booking is for, as far as lists and floor plans need to know. */
export interface BookingGuest extends GuestName {
    id: string;
}

export interface GuestProfile extends BookingGuest {
    organizationId: string;
    phoneNumber: string | null;
    email: string;
    notes: string;
    tags: GuestTag[];
    createdAt: string;
    updatedAt: string;
}

export interface Reservation {
    id: string;
    organizationId: string;
    venueId: string;
    eventId: string;
    /** Absent on legacy event bookings. */
    bookingType?: 'event';
    guestId: string;
    /** Copied from the profile, so a list needs no read per guest. Missing on bookings from before December 2026. */
    guestName?: GuestName;
    tableId: string | null;
    status: ReservationStatus;
    guestsCount: number;
    deposit: number;
    depositCurrency: string;
    notes: string;
    date: string;
    time: string;
    tag: ReservationTag | null;
    reservedBy: string;
    createdAt: string;
    updatedAt: string;
    createdBy: string;
}

/** What a report needs to know of an event booking. A year of them stays in memory, so the rest is left out. */
export type ReportBooking = Pick<Reservation, 'id' | 'eventId' | 'guestId' | 'guestName' | 'reservedBy' | 'createdAt' | 'updatedAt' | 'date' | 'time' | 'tag'>;

/** Whole days in the calendar of a venue, both included. */
export interface VenueDays {
    /** `YYYY-MM-DD`. */
    start: string;
    end: string;
    /** Missing on older venues, which use the time zone of the device. */
    timeZone?: string;
}

/** Restaurant bookings share the reservations collection with event bookings. */
export interface ServiceReservation extends Omit<Reservation, 'eventId' | 'bookingType' | 'date' | 'time'> {
    bookingType: 'service';
    bookingSource?: 'schedule' | 'floor' | 'list';
    eventId?: null;
    /** Local operating date in the venue's timezone, independent of midnight. */
    serviceDate: string;
    /** UTC ISO instants at the application boundary. */
    startsAt: string;
    endsAt?: string | null;
}

export type ScheduleReservation = Reservation | ServiceReservation;

export interface ActivityLog {
    id: string;
    organizationId: string;
    venueId: string | null;
    userId: string;
    entityType: ActivityEntityType;
    entityId: string;
    action: string;
    diff: Record<string, unknown> | null;
    createdAt: string;
}

// ── Event / Reservation / Guest Input Types ──

export interface CreateEventInput {
    organizationId: string;
    venueId: string;
    name: string;
    description?: string;
    startDate: string;
    endDate: string;
    status?: EventStatus;
    category?: string;
    entryPrice?: number;
    coverImageUrl?: string;
    floorMapSnapshotId?: string | null;
}

export interface UpdateEventInput {
    name?: string;
    description?: string;
    startDate?: string;
    endDate?: string;
    status?: EventStatus;
    category?: string;
    entryPrice?: number;
    coverImageUrl?: string;
    floorMapSnapshotId?: string | null;
}

export interface CreateEventFloorMapInput {
    eventId: string;
    venueId: string;
    organizationId: string;
    originalFloorMapId: string;
    originalFloorMapVersion: number;
    canvasData: string;
}

export interface CreateGuestProfileInput {
    organizationId: string;
    firstName: string;
    lastName: string;
    phoneNumber?: string | null;
    email?: string;
    notes?: string;
    tags?: GuestTag[];
}

export interface UpdateGuestProfileInput {
    firstName?: string;
    lastName?: string;
    phoneNumber?: string | null;
    email?: string;
    notes?: string;
    tags?: GuestTag[];
}

export interface CreateReservationInput {
    organizationId: string;
    venueId: string;
    eventId: string;
    guestId: string;
    guestName: GuestName;
    tableId?: string | null;
    status?: ReservationStatus;
    guestsCount: number;
    deposit?: number;
    depositCurrency?: string;
    notes?: string;
    date?: string;
    time?: string;
    tag?: ReservationTag;
    reservedBy?: string;
    createdBy: string;
}

export interface CreateServiceReservationInput {
    bookingSource?: 'schedule' | 'floor' | 'list';
    organizationId: string;
    venueId: string;
    guestId: string;
    guestName: GuestName;
    tableId: string | null;
    status: ReservationStatus;
    guestsCount: number;
    serviceDate: string;
    startsAt: string;
    endsAt?: string | null;
    createdBy: string;
    reservedBy: string;
    notes?: string;
    tag?: ReservationTag;
    deposit?: number;
    depositCurrency?: string;
}

export type UpdateServiceReservationInput = Partial<Pick<ServiceReservation,
    'guestName' | 'tableId' | 'status' | 'guestsCount' | 'serviceDate' | 'startsAt' | 'endsAt' | 'notes' | 'tag' | 'reservedBy'
>>;

export interface UpdateReservationInput {
    guestName?: GuestName;
    tableId?: string | null;
    status?: ReservationStatus;
    guestsCount?: number;
    deposit?: number;
    depositCurrency?: string;
    notes?: string;
    date?: string;
    time?: string;
    /** `null` takes the tag away. */
    tag?: ReservationTag | null;
    reservedBy?: string;
}

/**
 * Non-lifecycle fields preserved when moving a reservation to the waiting list.
 *
 * Excludes `status` and `tableId` so the detach write can never be overridden
 * by caller-supplied data (moveReservationToWaitingList hardcodes both).
 */
export type ExtraReservationUpdates = Partial<Omit<UpdateReservationInput, 'status' | 'tableId'>>;

export interface CreateActivityLogInput {
    organizationId: string;
    venueId: string | null;
    userId: string;
    entityType: ActivityEntityType;
    entityId: string;
    action: string;
    diff?: Record<string, unknown> | null;
}

// ── Onboarding Floor Map Types (collection: floorMaps) ──

export interface OnboardingFloorMap {
    id: string;
    name: string;
    ownerId: string;
    venueId: string | null;
    createdAt: string;
    updatedAt: string;
    hasBeenUpdated: boolean;
    createdBy: string | null;
    updatedBy: string | null;
}

export interface CreateOnboardingFloorMapInput {
    name: string;
    ownerId: string;
    venueId: string | null;
    createdBy: string | null;
    updatedBy?: string | null;
}

export interface UpdateOnboardingFloorMapInput {
    name?: string;
    updatedBy?: string;
}
