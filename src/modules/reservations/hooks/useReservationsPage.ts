import {useEffect, useMemo, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {useMediaQuery, useTheme} from '@mui/material';

import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useEventsByVenue} from '@/hooks/events.hooks';
import {useGuestsByOrganization} from '@/hooks/guests.hooks';
import {useReservationsByEvent, useReservationsByVenue} from '@/hooks/reservations.hooks';
import {useTablesByVenue} from '@/hooks/tables.hooks';
import {useUsersByOrganization} from '@/hooks/users.hooks';
import {useVenuesByOwner} from '@/hooks/venues.hooks';
import type {GuestProfile} from '@/types/firestore';
import type {TabType, ReservationDisplayData, StatsData} from '@modules/reservations/types';
import {buildReservationDisplayData} from '@modules/reservations/types';

export function useReservationsPage() {
    const navigate = useNavigate();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const {toggleDrawer} = useDrawer();

    const user = useAppSelector(selectUser);
    const {id: venueId, isLoading: isVenueLoading} = useActiveVenue();

    // Get orgId via venues query
    const {data: venuesData} = useVenuesByOwner(user?.uid);
    const activeVenue = useMemo(
        () => venuesData?.find((v) => v.id === venueId),
        [venuesData, venueId]
    );
    const orgId = activeVenue?.organizationId;

    // Queries
    const {
        data: events,
        isLoading: isLoadingEvents,
        isError: isEventsError,
        error: eventsError,
        refetch: refetchEvents,
    } = useEventsByVenue(venueId);

    const {data: guests} = useGuestsByOrganization(orgId);

    if (!orgId && venueId && !isVenueLoading) {
        // eslint-disable-next-line no-console
        console.warn('ReservationsPage: orgId unavailable — guest names will show as "Unknown"');
    }

    // Auto-select event
    const [selectedEventId, setSelectedEventId] = useState<string | null>(null);

    useEffect(() => {
        if (!events || events.length === 0) {
            setSelectedEventId(null);

            return;
        }

        const now = new Date();

        // 1. Currently running
        const running = events.filter(
            (e) => new Date(e.startDate) <= now && new Date(e.endDate) >= now
        );

        if (running.length > 0) {
            setSelectedEventId(running[0].id);

            return;
        }

        // 2. Nearest upcoming
        const sortedUpcoming = events
            .filter((e) => new Date(e.startDate) > now)
            .sort((a, b) => a.startDate.localeCompare(b.startDate));

        if (sortedUpcoming.length > 0) {
            setSelectedEventId(sortedUpcoming[0].id);

            return;
        }

        // 3. Latest past
        const sortedPast = events
            .filter((e) => new Date(e.endDate) < now)
            .sort((a, b) => b.startDate.localeCompare(a.startDate));

        if (sortedPast.length > 0) {
            setSelectedEventId(sortedPast[0].id);

            return;
        }

        // 4. Fallback — first event
        setSelectedEventId(events[0].id);
    }, [events]);

    // Reservations query — by event or by venue fallback
    const {
        data: eventReservations,
        isLoading: isLoadingEventReservations,
        isError: isEventReservationsError,
        error: eventReservationsError,
        refetch: refetchEventReservations,
    } = useReservationsByEvent(selectedEventId);

    const {
        data: venueReservations,
        isLoading: isLoadingVenueReservations,
        isError: isVenueReservationsError,
        error: venueReservationsError,
        refetch: refetchVenueReservations,
    } = useReservationsByVenue(venueId);

    const isGeneralMode = events && events.length === 0;
    const reservations = isGeneralMode ? venueReservations : eventReservations;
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

    const userLookup = useMemo<Map<string, string>>(() => {
        const map = new Map<string, string>();

        if (users) {
            for (const u of users) {
                const name = `${u.firstName} ${u.lastName}`.trim();
                map.set(u.id, name || u.email);
            }
        }

        return map;
    }, [users]);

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

    // Tab / Search state
    const [activeTab, setActiveTab] = useState<TabType>('upcoming');
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedReservationId, setSelectedReservationId] = useState<string | null>(null);

    // Build display data
    const allDisplayData = useMemo<ReservationDisplayData[]>(() => {
        if (!reservations) return [];

        return reservations.map((r) => buildReservationDisplayData(r, guestLookup, userLookup, tableLookup));
    }, [reservations, guestLookup, userLookup, tableLookup]);

    // Filter by tab
    const tabFiltered = useMemo<ReservationDisplayData[]>(() => {
        return allDisplayData.filter((r) => {
            switch (activeTab) {
                case 'upcoming':
                    return r.status === 'pending' || r.status === 'confirmed' || r.status === 'arrived' || !r.status;
                case 'checked_in':
                    return r.status === 'checked_in';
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

        return tabFiltered.filter(
            (r) =>
                r.guestName.toLowerCase().includes(q) ||
                r.guestPhone.includes(q) ||
                r.id.toLowerCase().includes(q) ||
                r.tableLabel.toLowerCase().includes(q)
        );
    }, [tabFiltered, searchQuery]);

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

        return {todayReservations: total, checkedIn, pending, history};
    }, [allDisplayData]);

    const isLoading =
        isVenueLoading || isLoadingEvents || isLoadingReservations;
    const isError = isEventsError || isReservationsError;
    const errorMessage =
        eventsError?.message ||
        reservationsError?.message ||
        'Something went wrong';

    const handleRefetch = () => {
        refetchEvents();
        refetchReservations();
    };

    return {
        // Navigation
        navigate,
        isMobile,
        toggleDrawer,

        // Events
        events,
        selectedEventId,
        setSelectedEventId,
        isGeneralMode,

        // Reservations
        reservations,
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
        errorMessage,
        handleRefetch,
    };
}
