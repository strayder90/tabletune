import type React from 'react';

import type {AppUser, BookingGuest, Event, GuestProfile, ReportBooking, VenueDays} from '@/types/firestore';

/** Date-range presets supported by the analytics filter bar. */
export type AnalyticsPresetKey = 'thisWeek' | 'lastWeek' | 'thisMonth' | 'lastMonth' | 'custom';

/** Sentinel used by the event selector to mean "no event filter". */
export const ANALYTICS_ALL_EVENTS = 'all';

export interface AnalyticsFilters {
    /** Page-local venue scope; independent of the globally active venue. */
    venueId: string;
    preset: AnalyticsPresetKey;
    eventId: string;
    customStart: string;
    customEnd: string;
}

/** Full venue document fields required to scope every analytics read and the mapper. */
export interface AnalyticsVenueScope {
    id: string;
    name: string;
    organizationId: string;
    ownerId: string;
    timeZone?: string;
}

/** `dayCount` is the number of filled days. */
export interface AnalyticsDateRange extends VenueDays {
    dayCount: number;
}

/** Raw reads composed by `useAnalyticsData`. */
export interface AnalyticsSource {
    reservations: ReportBooking[];
    events: Event[];
    users: AppUser[];
    /** Whoever can be among the top guests; nobody else is named in a report. */
    guests: AnalyticsGuest[];
}

/** A guest from before bookings carried names can have an email only. */
export type AnalyticsGuest = BookingGuest & Partial<Pick<GuestProfile, 'email'>>;

export interface AnalyticsTrendPoint {
    date: string;
    label: string;
    count: number;
}

export interface AnalyticsStaffDatum {
    uid: string;
    label: string;
    count: number;
    /** Already a percentage (0–100). Never multiply again at render time. */
    share: number;
}

export interface AnalyticsEventDatum {
    eventId: string;
    label: string;
    count: number;
}

/** Bookings of one hour of the day or one day of the week. */
export interface AnalyticsCountDatum {
    label: string;
    count: number;
}

export interface AnalyticsBookingTypeDatum extends AnalyticsCountDatum {
    key: 'planned' | 'walkIn';
    /** Already a percentage (0–100). */
    share: number;
}

/** What guests are booked for, and not when somebody wrote the booking down. */
export interface AnalyticsBookingPatterns {
    /** All 24 hours, from 06:00 on, so that one night stays together. */
    byHour: AnalyticsCountDatum[];
    /** Monday to Sunday. */
    byWeekday: AnalyticsCountDatum[];
    bookingTypes: AnalyticsBookingTypeDatum[];
}

export interface AnalyticsTeamRow {
    uid: string;
    label: string;
    email: string;
    count: number;
    /** Already a percentage (0–100). */
    share: number;
}

export interface AnalyticsTopCreator {
    uid: string;
    label: string;
    count: number;
    /** Already a percentage (0–100). */
    share: number;
}

export interface AnalyticsTopGuestDatum {
    guestId: string;
    label: string;
    count: number;
    /** Already a percentage (0–100). */
    share: number;
}

export interface AnalyticsGuestFrequencyDatum {
    key: 'repeat' | 'oneTime';
    label: 'Repeat' | 'One-time';
    /** Distinct guests in the bucket, not reservations. */
    count: number;
    /** Already a percentage (0–100) of classified guests. */
    share: number;
}

export interface AnalyticsGuestAnalytics {
    topGuests: AnalyticsTopGuestDatum[];
    guestFrequency: AnalyticsGuestFrequencyDatum[];
}

export interface AnalyticsSummary {
    totalReservations: number;
    activeTeamMembers: number;
    /** `null` only when the range has no days; zero reservations on a valid range is `0`. */
    averagePerDay: number | null;
    topCreator: AnalyticsTopCreator | null;
}

export interface AnalyticsViewModel extends AnalyticsGuestAnalytics, AnalyticsBookingPatterns {
    range: AnalyticsDateRange;
    summary: AnalyticsSummary;
    trend: AnalyticsTrendPoint[];
    byStaff: AnalyticsStaffDatum[];
    byEvent: AnalyticsEventDatum[];
    teamRows: AnalyticsTeamRow[];
    hasReservations: boolean;
}

export interface AnalyticsEventOption {
    id: string;
    name: string;
}

/** Props for the shared analytics filter bar (desktop header and mobile sheet). */
export interface AnalyticsFilterBarProps {
    venueOptions: AnalyticsVenueScope[];
    filters: AnalyticsFilters;
    eventOptions: AnalyticsEventOption[];
    rangeError: string | null;
    onVenueChange: (venueId: string) => void;
    onPresetChange: (preset: AnalyticsPresetKey) => void;
    onEventChange: (eventId: string) => void;
    onCustomStartChange: (value: string) => void;
    onCustomEndChange: (value: string) => void;
    /** Keep the native OS/touch pickers (mobile bottom sheet); desktop passes false for MUI menus. */
    useNativeSelect?: boolean;
}

/** Shared contract for the presentational chart cards in the analytics module. */
export interface AnalyticsChartCardProps {
    testId: string;
    title: string;
    /** One line about what is counted. */
    subtitle?: string;
    children: React.ReactNode;
    /** Vertically centers the card body within the card's remaining height; defaults to false. */
    centerContent?: boolean;
}
