import {useCallback, useEffect, useMemo, useState} from 'react';
import {useNavigate, useSearchParams} from 'react-router-dom';
import {useMediaQuery, useTheme} from '@mui/material';

import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useEventsByVenue, useOperationalEvents} from '@/hooks/events.hooks';
import {useOperationsTab} from '@/hooks/useOperationsTab';
import {useReservationMode} from '@/hooks/useReservationMode';
import {getEventPhase, sortByArrival} from '@/utils/operations';
import {useBookingGuests, useGuestProfiles} from '@/hooks/guests.hooks';
import {useReservationsByEvent, useServiceReservations} from '@/hooks/reservations.hooks';
import {useVenue} from '@/hooks/venues.hooks';
import {getCurrentWorkDate, resolveVenueTimeZone} from '@/utils/venue-time';
import {useTablesByVenue} from '@/hooks/tables.hooks';
import {useUser, useUsersByOrganization} from '@/hooks/users.hooks';
import {useAppDispatch, useAppSelector} from '@redux/hooks';
import {setReservationTab, type OperationsTab} from '@redux/reservations/ReservationsSlice';
import {selectReservationTab} from '@redux/reservations/reservationsSelectors';
import type {BookingGuest, ScheduleReservation} from '@/types/firestore';
import type {TabType, ReservationDisplayData, StatsData} from '@modules/reservations/types';
import {buildReservationDisplayData} from '@modules/reservations/types';

/** Three digits or more, written the way people write phone numbers. */
const PHONE_SEARCH = /^\+?(?:[\s()/.-]*\d){3,}[\s()/.-]*$/;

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

    const mode = useReservationMode();
    // Guests can wait for a later event long before its day, and this page is where they are listed.
    const operations = useOperationsTab(mode, {plansAhead: true});
    const {setTab: chooseTab} = operations;
    const {hasDayToDay, activeEvent, hours, now} = mode;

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
    const isRestaurantLink = searchParams.get('mode') === 'restaurant';

    // Queries
    const currentEvents = useOperationalEvents(venueId, orgId);
    // The restaurant's day needs no other events. The event half can also list a completed one, and a link can lead to it.
    const needsAllEvents = mode.isResolved && !(hasDayToDay && (isRestaurantLink || (!requestedEventId && operations.tab === 'day')));
    const allEvents = useEventsByVenue(needsAllEvents ? venueId : null, orgId);
    const isLinkKnown = !requestedEventId || isRestaurantLink || allEvents.data !== undefined
        || Boolean(currentEvents.data?.some(({id}) => id === requestedEventId));
    // Nobody waits for the completed ones, except to find out whether the linked event exists.
    const events = isLinkKnown ? allEvents.data ?? currentEvents.data : undefined;
    const eventsError = currentEvents.error ?? allEvents.error;
    const isEventsError = currentEvents.isError || allEvents.isError;
    const isLoadingEvents = currentEvents.isLoading || (events === undefined && allEvents.isLoading);

    // Only events that are running or still to come can be chosen.
    const activeEvents = useMemo(
        () => events?.filter((event) => getEventPhase(event, hours, now) !== 'past') ?? null,
        [events, hours, now]
    );

    const setSelectedEventId = useCallback((id: string | null) => {
        setSearchParams((previous) => {
            const next = new URLSearchParams(previous);

            if (id) next.set('eventId', id);
            else next.delete('eventId');

            next.delete('mode');

            return next;
        }, {replace: true});
    }, [setSearchParams]);

    // A link to one event, or to the restaurant list, wins over the tab the clock picks.
    const linkedEventId = requestedEventId && events?.some((event) => event.id === requestedEventId) ? requestedEventId : null;
    const isGeneralMode = hasDayToDay && (isRestaurantLink || (events !== undefined && !linkedEventId && operations.tab === 'day'));
    const selectedEventId = isGeneralMode || events === undefined ? null : linkedEventId ?? activeEvent?.id ?? null;

    /** Picking a tab by hand drops whatever the link asked for. */
    const setTab = useCallback((tab: OperationsTab) => {
        chooseTab(tab);
        setSelectedEventId(null);
    }, [chooseTab, setSelectedEventId]);

    // Reset selection when the chosen event no longer exists (e.g. it was
    // deleted/deactivated elsewhere mid-session). Check ALL events — a past
    // active/selected event is still a valid target and must NOT be reset.
    // Auto-select invariant is preserved: this only clears a stale id, it
    // never force-selects anything.
    useEffect(() => {
        if (requestedEventId && allEvents.data && !allEvents.data.some((e) => e.id === requestedEventId)) {
            setSelectedEventId(null);
        }
    }, [requestedEventId, allEvents.data, setSelectedEventId]);

    // Whether the "Select event" dropdown should be shown at all
    const hasActiveEvent = Boolean(activeEvent);
    const hasUpcomingEvents = (activeEvents?.length ?? 0) > 0;
    const showEventFilter = !isGeneralMode && (hasActiveEvent || hasUpcomingEvents);

    // Reservations query — by event or by venue fallback
    const {
        data: eventReservations,
        isLoading: isLoadingEventReservations,
        isError: isEventReservationsError,
        error: eventReservationsError,
        refetch: refetchEventReservations,
    } = useReservationsByEvent(selectedEventId, orgId);

    const reservations = isGeneralMode ? undefined : eventReservations;
    const {data: venue, isLoading: isLoadingVenue} = useVenue(venueId);
    const {timeZone} = resolveVenueTimeZone(venue?.timeZone);
    const requestedWorkDate = searchParams.get('workDate');
    const workDate = requestedWorkDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedWorkDate) &&
        Number.isFinite(Date.parse(requestedWorkDate)) && new Date(requestedWorkDate).toISOString().slice(0, 10) === requestedWorkDate
        ? requestedWorkDate : getCurrentWorkDate(venue, now);
    const setWorkDate = useCallback((date: string) => {
        setSearchParams((previous) => {
            const next = new URLSearchParams(previous);
            next.set('workDate', date);

            return next;
        }, {replace: true});
    }, [setSearchParams]);
    // The hours of the venue decide which day it is, so the bookings wait for them.
    const {
        data: dayReservations,
        isLoading: isLoadingDayReservations,
        isPlaceholderData: isLoadingOtherDay,
        isError: isDayReservationsError,
        error: dayReservationsError,
        refetch: refetchDayReservations,
    } = useServiceReservations(orgId, isGeneralMode && !isLoadingVenue ? venueId : null, workDate, workDate, {keepPrevious: true});
    const isListLoading = isGeneralMode && Boolean(isLoadingOtherDay);
    const serviceReservations = isGeneralMode && !isListLoading ? dayReservations : undefined;
    const {data: guests} = useBookingGuests(orgId, isGeneralMode ? serviceReservations : eventReservations);

    const isLoadingReservations = isGeneralMode
        ? isLoadingVenue || isLoadingDayReservations
        : isLoadingEventReservations;
    const isReservationsError = isGeneralMode
        ? isDayReservationsError
        : isEventReservationsError;
    const reservationsError = isGeneralMode
        ? dayReservationsError
        : eventReservationsError;
    const refetchReservations = isGeneralMode
        ? refetchDayReservations
        : refetchEventReservations;

    // Build guest lookup map
    const guestLookup = useMemo(() => new Map<string, BookingGuest>((guests ?? []).map((guest) => [guest.id, guest])), [guests]);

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
    // Phone numbers stand on the profiles only, so those are read once somebody looks for a number.
    const isPhoneSearch = PHONE_SEARCH.test(searchQuery.trim());
    const {data: profiles, isLoading: isLoadingPhones} = useGuestProfiles(isPhoneSearch ? orgId : null,
        isGeneralMode ? serviceReservations : eventReservations);

    // Build display data
    const selectedEvent = events?.find((event) => event.id === selectedEventId);
    const sortedReservations = useMemo<ScheduleReservation[]>(
        () => sortByArrival<ScheduleReservation>((isGeneralMode ? serviceReservations : eventReservations) ?? [], hours, selectedEvent),
        [isGeneralMode, serviceReservations, eventReservations, hours, selectedEvent]
    );
    const allDisplayData = useMemo<ReservationDisplayData[]>(() => {
        return sortedReservations.map((r) => buildReservationDisplayData(r, guestLookup, userLookup, tableLookup, timeZone));
    }, [sortedReservations, guestLookup, userLookup, tableLookup, timeZone]);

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
        const called = new Set(isPhoneSearch ? profiles?.filter(({phoneNumber}) => phoneNumber?.includes(q)).map(({id}) => id) : []);

        return allDisplayData.filter(
            (r) =>
                r.guestName.toLowerCase().includes(q) ||
                called.has(r.guestId) ||
                r.id.toLowerCase().includes(q) ||
                r.tableLabel.toLowerCase().includes(q)
        );
    }, [allDisplayData, tabFiltered, searchQuery, isPhoneSearch, profiles]);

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

    // The same objects between renders, so that the toolbar is only drawn again when something in it changes.
    const shownOperations = useMemo(() => ({...operations, tab: isGeneralMode ? 'day' as const : 'event' as const, setTab}), [operations, isGeneralMode, setTab]);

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

        void currentEvents.refetch();

        if (needsAllEvents) void allEvents.refetch();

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
        mode,
        operations: shownOperations,

        // Reservations
        reservations,
        serviceReservations,
        /** Another day or the phone numbers for a search are loading while the page itself stays. */
        isListLoading: isListLoading || (isLoadingPhones && !searchedData.length),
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


