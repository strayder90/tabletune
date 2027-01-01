import {useCallback, useEffect, useMemo} from 'react';

import {useAppSelector, useAppDispatch} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useVenuesByOwner, useVenuesByIds} from '@/hooks/venues.hooks';
import {useUser} from '@/hooks/users.hooks';
import {selectVenue, clearVenue} from '@redux/venue/VenueSlice';
import {selectSelectedVenueId} from '@redux/venue/venueSelectors';
import {isStaffRole} from '@utils/roleUtils';
import type {VenueServiceHours} from '@/types/firestore';
import type {FirestoreServiceError} from '@/services/errors';

export interface ActiveVenue {
    id: string | undefined;
    name: string | undefined;
    organizationId: string | undefined;
    /** UID of the active venue's owner, used to include owners in the analytics roster. */
    ownerId?: string;
    /** Missing legacy settings use event-based reservations. Undefined means no venue resolved. */
    dayToDayBusiness?: boolean;
    timeZone?: string;
    serviceHours?: VenueServiceHours;
    defaultFloorCount?: 1 | 2;
    isLoading: boolean;
    /**
     * True when the ACTIVE venue list read failed (denied / transport error).
     *
     * Surfaced so callers can show a retryable state instead of an empty list
     * that reads as "this account has no venues".
     */
    venuesError: boolean;
    /** What went wrong then. */
    venuesFailure?: FirestoreServiceError | null;
    /**
     * True once the ACTIVE venue list is SETTLED SUCCESSFULLY — which includes
     * the legitimate "this actor has zero venues" answer.
     *
     * `venuesError` is the FAILED sentinel, not the settled one: a staff member
     * with no `venueIds` leaves `useVenuesByIds` DISABLED, and a disabled v5
     * query reports `isError === false` and `isLoading === false`, so an empty
     * list is indistinguishable from an unresolved one on those two flags alone.
     * Callers gating a loader on "no org yet" must use THIS flag — keying them on
     * `!venuesError` left those users on a permanent spinner with no escape.
     */
    venuesResolved: boolean;
    /** Re-runs the ACTIVE venue list read — the retry for a `venuesError`. */
    refetchVenues: () => void;
    /** Role-aware venues (owned for owners, assigned for team members) with full doc scope fields. */
    venues: {id: string; name: string; organizationId: string; ownerId: string; timeZone?: string}[];
}

export function useActiveVenue(): ActiveVenue {
    const user = useAppSelector(selectUser);
    const dispatch = useAppDispatch();
    const selectedVenueId = useAppSelector(selectSelectedVenueId);

    // Org-assigned team members (manager / hostess / staff) are bound to venues
    // through their user doc `venueIds` — never through the venue `ownerId`.
    // Owners keep using the owner-scoped query. Both hooks are unconditional
    // and self-disable on empty/null inputs (Rules of Hooks).
    const profileQuery = useUser(user?.uid);
    const profile = profileQuery.data;
    const isStaff = isStaffRole(profile?.role);
    const ownedQuery = useVenuesByOwner(isStaff ? null : user?.uid);
    const assignedQuery = useVenuesByIds(isStaff ? (profile?.venueIds ?? []) : []);
    const {data: owned, isLoading: ownedLoading, isError: ownedError} = ownedQuery;
    const {data: assigned, isLoading: assignedLoading, isError: assignedError} = assignedQuery;

    const venues = useMemo(
        () => (isStaff ? (assigned ?? []) : (owned ?? [])),
        [isStaff, assigned, owned]
    );
    // The same list between renders, so that pages can depend on it.
    const scopes = useMemo(() => venues.map(({id, name, organizationId, ownerId, timeZone}) => ({id, name, organizationId, ownerId, timeZone})), [venues]);
    const isLoading = isStaff ? assignedLoading : ownedLoading;
    const venuesError = Boolean(profileQuery.isError || (isStaff ? assignedError : ownedError));

    const venuesFailure = profileQuery.error ?? (isStaff ? assignedQuery.error : ownedQuery.error);

    // The venue LIST is not resolvable until the profile read settles: a staff
    // member's `venueIds` live on the profile, and `useVenuesByIds` is DISABLED
    // (not erroring, not "empty") while they are still undefined. Treating that
    // window as "the actor has no venues" would clear a perfectly valid
    // persisted selection on every cold start. Same settle sentinel
    // `usePermissionGate` uses: a read that FAILED is settled too.
    const profileSettled = profile !== undefined
        || profileQuery.isSuccess
        || profileQuery.isError;

    // A FAILED read is also not proof of an empty list — the caller gets
    // `venuesError` to render a retry for, and a failed profile read even sends
    // the hook down the WRONG branch (owner-scoped instead of `venueIds`) — so
    // the selection is left untouched rather than cleared on a transient failure.
    const venuesResolved = profileSettled
        && !profileQuery.isError
        && !isLoading
        && !venuesError;

    // Resolve the SELECTED venue first, then derive `id` AND `organizationId`
    // from that ONE venue.
    //
    // A persisted `selectedVenueId` is not trustworthy on its own: it is cleared
    // only on logout, so a user unassigned from the venue it names (org reassign,
    // `venueIds` edited) still carries it. Falling back to `venues[0]` for the
    // organization while keeping the stale id paired a venue with ANOTHER
    // venue's org — a cross-tenant pair that errors `useReservationsByVenue`
    // and can write a user doc into the wrong org with a foreign `venueIds`.
    const selectedVenue = venues.find((v) => v.id === selectedVenueId);

    // Only once the list has resolved can a missing id be called STALE.
    const hasStaleSelection = Boolean(selectedVenueId) && !selectedVenue && venuesResolved;

    // Retry for a failed venue read. Only the ACTIVE branch is re-run — the
    // inactive one is disabled, so refetching it would issue a query the caller
    // never asked for.
    const refetchVenues = useCallback(() => {
        if (profileQuery.isError) {
            void profileQuery.refetch();

            return;
        }
        const activeQuery = isStaff ? assignedQuery : ownedQuery;

        void activeQuery.refetch();
    }, [isStaff, profileQuery, assignedQuery, ownedQuery]);

    // The single resolved venue every field is read from. `undefined` means "no
    // venue this actor can use" — never a mixed pair.
    const activeVenue = selectedVenue ?? venues[0];

    // Auto-select the first venue when none is selected OR the persisted one is
    // stale; clear it outright when the actor has no venues at all, so the next
    // session does not start from a dangling id.
    useEffect(() => {
        if (!venuesResolved) {
            return;
        }

        if (venues.length > 0) {
            if (!selectedVenueId || hasStaleSelection) {
                dispatch(selectVenue(venues[0].id));
            }
        } else if (selectedVenueId) {
            dispatch(clearVenue());
        }
    }, [venues, selectedVenueId, hasStaleSelection, venuesResolved, dispatch]);

    return {
        id: activeVenue?.id,
        name: activeVenue?.name,
        organizationId: activeVenue?.organizationId,
        ownerId: activeVenue?.ownerId,
        dayToDayBusiness: activeVenue ? activeVenue.dayToDayBusiness === true : undefined,
        timeZone: activeVenue?.timeZone,
        serviceHours: activeVenue?.serviceHours,
        defaultFloorCount: activeVenue?.defaultFloorCount,
        isLoading,
        venuesError,
        venuesFailure,
        venuesResolved,
        refetchVenues,
        venues: scopes,
    };
}
