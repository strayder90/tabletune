import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useNavigate, useSearchParams} from 'react-router-dom';
import {useMediaQuery, useTheme} from '@mui/material';

import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {selectActiveEvent} from '@modules/dashboard/utils/dashboardOverview';
import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useEventsByVenue} from '@/hooks/events.hooks';
import {useGuestsByOrganization} from '@/hooks/guests.hooks';
import {useReservationsByEvent, useServiceReservationsByVenue} from '@/hooks/reservations.hooks';
import {useVenue} from '@/hooks/venues.hooks';
import {getVenueToday, resolveVenueTimeZone} from '@/utils/venue-time';
import {useTablesByVenue} from '@/hooks/tables.hooks';
import {useUser, useUsersByOrganization} from '@/hooks/users.hooks';
import {useAppDispatch, useAppSelector} from '@redux/hooks';
import {setReservationTab} from '@redux/reservations/ReservationsSlice';
import {selectReservationTab} from '@redux/reservations/reservationsSelectors';
import type {GuestProfile} from '@/types/firestore';
import type {TabType, ReservationDisplayData, StatsData} from '@modules/reservations/types';
import {buildReservationDisplayData} from '@modules/reservations/types';

export function useReservationsPage() {
    const navigate = useNavigate();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const {toggleDrawer} = useDrawer();

    const {
        id: venueId,
        organizationId: orgId,
        ownerId,
        isLoading: isVenueLoading,
        venuesError,
        venuesResolved,
        refetchVenues,
        dayToDayBusiness,
    } = useActiveVenue();

    // ORG SCOPE — the organization is the ACTIVE VENUE's owner uid, and for an
    // org-assigned team member that is NOT `user.uid`, so the org is `undefined`
    // until the venue resolves. The org-scoped queries below are
    // `enabled: !!venueId && !!orgId`, so they simply wait.
    //
    // "No org yet" is NOT the same as "still resolving", and `venuesError` is not
    // the settled sentinel: a staff member whose `venueIds` is empty leaves
    // `useVenuesByIds` DISABLED, and a disabled v5 query reports BOTH
    // `isLoading === false` and `isError === false`. `venuesResolved` is the
    // settled-successfully flag that separates that (legitimate, empty) answer
    // from the unresolved window, and `venuesError` still short-circuits a FAILED
    // read — which is settled too and must reach the page as a retryable state,
    // not a loader.
    const isOrgPending = !orgId && !venuesResolved && !venuesError;

    // Queries
    const {
        data: events,
        isLoading: isLoadingEvents,
        isError: isEventsError,
        error: eventsError,
        refetch: refetchEvents,
    } = useEventsByVenue(venueId, orgId);

    // Filter out past events — only show today & future (compare YYYY-MM-DD dates only)
    const activeEvents = useMemo(
        () =>
            events?.filter((e) => {
                // startDate is YYYY-MM-DD (from form)
                if (!e.startDate) return false;
                // Compare date-only: strip time from "today" for fair comparison
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                const [y, m, d] = e.startDate.split('T')[0]!.split('-').map(Number);
                const eventDate = new Date(y, m - 1, d);

                return eventDate >= today;
            }) ?? null,
        [events]
    );

    const {data: guests} = useGuestsByOrganization(orgId);

    if (!orgId && venueId && !isVenueLoading && import.meta.env.DEV) {
        // eslint-disable-next-line no-console
        console.warn('ReservationsPage: orgId unavailable — guest names will show as "Unknown"');
    }

    // Keep the filter in the URL so route changes and browser Back retain it.
    const [searchParams, setSearchParams] = useSearchParams();
    // Older links may contain a status card. Remove it without using it as state.
    useEffect(() => {
        if (!searchParams.has('tab')) return;

        setSearchParams((previous) => {
            const next = new URLSearchParams(previous);
            next.delete('tab');

            return next;
        }, {replace: true});
    }, [searchParams, setSearchParams]);

    const requestedEventId = searchParams.get('eventId');
    const setSelectedEventId = useCallback((id: string | null) => {
        setSearchParams((previous) => {
            const next = new URLSearchParams(previous);

            if (id) next.set('eventId', id);
            else next.delete('eventId');

            next.delete('mode');

            return next;
        }, {replace: true});
    }, [setSearchParams]);

    // Keep active-event metadata available for the selector and past-event banner.
    const activeEvent = useMemo(
        () => selectActiveEvent(events),
        [events]
    );

    const previousActiveEventId = useRef<string | null | undefined>(undefined);
    const activeEventId = activeEvent?.id ?? null;
    const activeEventChanged = previousActiveEventId.current !== undefined && previousActiveEventId.current !== activeEventId;
    const hasExplicitEvent = searchParams.get('mode') !== 'restaurant' &&
        Boolean(requestedEventId && events?.some((event) => event.id === requestedEventId));
    const isGeneralMode = dayToDayBusiness === true && events !== undefined && !activeEvent &&
        (!hasExplicitEvent || activeEventChanged);
    const selectedEventId = isGeneralMode || events === undefined ? null
        : activeEventChanged || (searchParams.get('mode') === 'restaurant' && activeEventId) ? activeEventId
        : events.some((event) => event.id === requestedEventId) ? requestedEventId : activeEventId;

    useEffect(() => {
        if (events === undefined) return;

        if (activeEventChanged && requestedEventId) setSelectedEventId(null);
        previousActiveEventId.current = activeEventId;
    }, [events, activeEventChanged, activeEventId, requestedEventId, setSelectedEventId]);

    // Reset selection when the chosen event no longer exists (e.g. it was
    // deleted/deactivated elsewhere mid-session). Check ALL events — a past
    // active/selected event is still a valid target and must NOT be reset.
    // Auto-select invariant is preserved: this only clears a stale id, it
    // never force-selects anything.
    useEffect(() => {
        if (requestedEventId && events && !events.some((e) => e.id === requestedEventId)) {
            setSelectedEventId(null);
        }
    }, [requestedEventId, events, setSelectedEventId]);

    // Whether the "Select event" dropdown should be shown at all
    const hasActiveEvent = Boolean(activeEvent);
    const hasUpcomingEvents = (activeEvents?.length ?? 0) > 0;
    const showEventFilter = !isGeneralMode && (hasActiveEvent || hasUpcomingEvents);

    // True when an active event EXISTS but its startDate is before today (i.e.
    // it did not survive the activeEvents >= today filter). activeEvents null
    // (still loading) → false; activeEvents contains the active event
    // (future/today active) → false; activeEvents empty + activeEvent exists
    // → true (it must be past).
    const isActiveEventPast = Boolean(activeEvent?.startDate) && (activeEvents
        ? !activeEvents.some((e) => e.id === activeEvent?.id)
        : false);

    const showPassedEventBanner = isActiveEventPast && selectedEventId === activeEvent?.id;

    // Reservations query — by event or by venue fallback
    const {
        data: eventReservations,
        isLoading: isLoadingEventReservations,
        isError: isEventReservationsError,
        error: eventReservationsError,
        refetch: refetchEventReservations,
    } = useReservationsByEvent(selectedEventId, orgId);

    const {
        data: venueReservations,
        isLoading: isLoadingVenueReservations,
        isError: isVenueReservationsError,
        error: venueReservationsError,
        refetch: refetchVenueReservations,
    } = useServiceReservationsByVenue(isGeneralMode ? venueId : null, orgId);

    const reservations = isGeneralMode ? undefined : eventReservations;
    const {data: venue} = useVenue(venueId);
    const {timeZone} = resolveVenueTimeZone(venue?.timeZone);
    const requestedWorkDate = searchParams.get('workDate');
    const workDate = requestedWorkDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedWorkDate) &&
        Number.isFinite(Date.parse(requestedWorkDate)) && new Date(requestedWorkDate).toISOString().slice(0, 10) === requestedWorkDate
        ? requestedWorkDate : getVenueToday(timeZone);
    const setWorkDate = useCallback((date: string) => {
        setSearchParams((previous) => {
            const next = new URLSearchParams(previous);
            next.set('workDate', date);

            return next;
        }, {replace: true});
    }, [setSearchParams]);
    const isLoadingReservations = isGeneralMode
        ? isLoadingVenueReservations
        : isLoadingEventReservations;
    const isReservationsError = isGeneralMode
        ? isVenueReservationsError
        : isEventReservationsError;
    const reservationsError = isGeneralMode
        ? venueReservationsError
        : eventReservationsError;
    const refetchReservations = isGeneralMode
        ? refetchVenueReservations
        : refetchEventReservations;

    // Build guest lookup map
    const guestLookup = useMemo<Map<string, GuestProfile>>(() => {
        const map = new Map<string, GuestProfile>();

        if (guests) {
            for (const g of guests) {
                map.set(g.id, g);
            }
        }

        return map;
    }, [guests]);

    // Users for creator name lookup
    const {data: users} = useUsersByOrganization(orgId);
    const {data: owner} = useUser(ownerId);

    const userLookup = useMemo<Map<string, string>>(() => {
        const map = new Map<string, string>();

        if (users) {
            for (const u of users) {
                const name = `${u.firstName} ${u.lastName}`.trim();
                map.set(u.id, name || u.email);
            }
        }

        if (owner && owner.id === ownerId) {
            const name = `${owner.firstName} ${owner.lastName}`.trim();
            map.set(owner.id, name || owner.email);
        }

        return map;
    }, [users, owner, ownerId]);

    // Tables for label lookup
    const {data: tables} = useTablesByVenue(venueId);

    const tableLookup = useMemo<Map<string, string>>(() => {
        const map = new Map<string, string>();

        if (tables) {
            for (const t of tables) {
                map.set(t.id, t.label);
            }
        }

        return map;
    }, [tables]);

    // Keep the selected card across list, edit and details route remounts.
    const dispatch = useAppDispatch();
    const activeTab = useAppSelector(selectReservationTab);
    const setActiveTab = useCallback((tab: TabType) => {
        dispatch(setReservationTab(tab));
    }, [dispatch]);

    // Search state
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedReservationId, setSelectedReservationId] = useState<string | null>(null);

    // Build display data
    const allDisplayData = useMemo<ReservationDisplayData[]>(() => {
        const items = isGeneralMode ? venueReservations : eventReservations;

        return (items ?? []).filter((r) => !isGeneralMode ||
            (r.bookingType === 'service' ? r.serviceDate : r.date?.slice(0, 10)) === workDate
        ).map((r) => buildReservationDisplayData(r, guestLookup, userLookup, tableLookup, timeZone));
    }, [isGeneralMode, venueReservations, eventReservations, guestLookup, userLookup, tableLookup, timeZone, workDate]);

    // Filter by tab
    const tabFiltered = useMemo<ReservationDisplayData[]>(() => {
        return allDisplayData.filter((r) => {
            switch (activeTab) {
                case 'upcoming':
                    return r.status !== 'waiting' && (r.status === 'pending' || r.status === 'confirmed' || r.status === 'arrived' || !r.status);
                case 'checked_in':
                    return r.status === 'checked_in';
                case 'waiting':
                    return r.status === 'waiting';
                case 'history':
                    return true; // Show all reservations
                default:
                    return false;
            }
        });
    }, [allDisplayData, activeTab]);

    // Search filter
    const searchedData = useMemo<ReservationDisplayData[]>(() => {
        if (!searchQuery.trim()) return tabFiltered;
        const q = searchQuery.toLowerCase();

        return allDisplayData.filter(
            (r) =>
                r.guestName.toLowerCase().includes(q) ||
                r.guestPhone.includes(q) ||
                r.id.toLowerCase().includes(q) ||
                r.tableLabel.toLowerCase().includes(q)
        );
    }, [allDisplayData, tabFiltered, searchQuery]);

    // Stats
    const stats = useMemo<StatsData>(() => {
        const total = allDisplayData.length;
        const checkedIn = allDisplayData.filter(
            (r) => r.status === 'checked_in'
        ).length;
        const pending = allDisplayData.filter(
            (r) =>
                r.status === 'pending' ||
                r.status === 'confirmed' ||
                r.status === 'arrived' ||
                !r.status
        ).length;
        const history = allDisplayData.filter(
            (r) =>
                r.status === 'completed' ||
                r.status === 'cancelled' ||
                r.status === 'no_show'
        ).length;
        const waitList = allDisplayData.filter(
            (r) => r.status === 'waiting'
        ).length;

        return {todayReservations: total, checkedIn, pending, waitList, history};
    }, [allDisplayData]);

    // ORG RESOLUTION WINDOW — every org-scoped query above is
    // `enabled: !!venueId && !!orgId`, and a DISABLED TanStack Query v5 query
    // reports BOTH `isLoading === false` and `isError === false`. Folding
    // `isOrgPending` into `isLoading` keeps the page's single loader gate
    // authoritative, so the window renders the spinner instead of the empty
    // state. `venuesError` short-circuits it: a FAILED read is settled too and
    // must reach the page as a retryable state, not a loader.
    const isLoading =
        isVenueLoading || (!venuesResolved && !venuesError) || isOrgPending || isLoadingEvents || (Boolean(venueId && orgId) && events === undefined && !isEventsError) || isLoadingReservations;
    const isError = isEventsError || isReservationsError;
    const errorMessage =
        eventsError?.message ||
        reservationsError?.message ||
        'Something went wrong';

    /**
     * Retries whichever read failed: a denied/timed-out VENUE read (the org-scoped
     * event/reservation queries are disabled in that state, so retrying them would
     * be a no-op that left the user stuck on the error state) or the reads
     * themselves.
     */
    const handleRefetch = () => {
        if (venuesError) {
            refetchVenues();

            return;
        }

        refetchEvents();
        refetchReservations();
    };

    return {
        // Navigation
        navigate,
        isMobile,
        toggleDrawer,

        // Events are filtered by date; activeEvent is available separately for the selector.
        events: activeEvents,
        activeEvent,
        selectedEventId,
        setSelectedEventId,
        isGeneralMode,
        workDate,
        setWorkDate,
        hasActiveEvent,
        showEventFilter,
        isActiveEventPast,
        showPassedEventBanner,

        // Reservations
        reservations,
        serviceReservations: venueReservations,
        searchedData,
        allDisplayData,
        stats,

        // Tab / Search
        activeTab,
        setActiveTab,
        searchQuery,
        setSearchQuery,
        selectedReservationId,
        setSelectedReservationId,

        // Loading / Error
        isLoading,
        isError,
        venuesError,
        errorMessage,
        handleRefetch,
    };
}


