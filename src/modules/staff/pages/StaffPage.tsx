import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {useLocation, useNavigate, useParams} from 'react-router-dom';
import {
    Box,
    Button,
    Container,
    IconButton,
    Stack,
    SwipeableDrawer,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import {Add, CloseRounded, PeopleOutlined, SearchOffOutlined} from '@mui/icons-material';

import {useCloseRouteDialog} from '@modules/app/components/RouteHistoryProvider';
import EmptyListMessage from '@modules/app/components/EmptyListMessage';
import {useFilterSheetSlotProps} from '@modules/app/hooks/useFilterSheetSlotProps';
import MobileFilterButton from '@modules/app/components/MobileFilterButton';
import {useMobileNavHandler} from '@modules/dashboard/hooks/useMobileNavHandler';
import ListPagination from '@modules/app/components/ListPagination';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import PageHeader from '@modules/app/components/PageHeader';
import PageScrollArea from '@modules/app/components/PageScrollArea';
import PageShell from '@modules/app/components/PageShell';
import ErrorState from '@modules/app/components/ErrorState';
import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useUsersByOrganization, useCreateUserAccount, useUpdateUser, useDeleteUser} from '@/hooks/users.hooks';
import {useRoles} from '@/hooks/roles.hooks';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {PermissionAction} from '@/utils/permission';
import {findDefaultRoleByKind} from '@/services/roles';
import type {AppUser, CreateAppUserInput, RoleKind, UpdateAppUserInput, UserRole} from '@/types/firestore';
import {MOBILE_NAV_LIFT} from '@utils/layout/constants';
import ErrorDialog from '@modules/app/components/ErrorDialog';
import {getErrorMessage} from '@modules/app/utils/errorMessages';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import type {CreateStaffInput, CustomRole, StaffMember} from '@modules/staff/types';
import {getRoleKey, mayAssignRole} from '@modules/staff/utils/staffRole';
import StaffCard from '@modules/staff/components/StaffCard';
import StaffDetailsModal from '@modules/staff/components/StaffDetailsModal';
import StaffFilters from '@modules/staff/components/StaffFilters';
import StaffTable from '@modules/staff/components/StaffTable';
import CreateStaffDialog from '@modules/staff/components/CreateStaffDialog';

/** Stable no-op for the Drawer's required `onOpen` callback. */
function noopSheetOpen(): void {}

const PAGE_SIZE = 10;

function StaffPage(): React.JSX.Element {
    const closeRouteDialog = useCloseRouteDialog('/admin/staff');
    const navigate = useNavigate();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const handleMobileNavChange = useMobileNavHandler();
    const {isDrawerOpen, toggleDrawer} = useDrawer();
    const user = useAppSelector(selectUser);
    // Role-aware venue + org resolution: `useActiveVenue` reads the OWNER's
    // venues for an owner and the user doc's `venueIds` for an org-assigned team
    // member. The owner-scoped lookup used here returned nothing for a team
    // member, so the venue dropdown was empty and the create payload carried
    // the signed-in user's uid as `organizationId` instead of the org.
    const {
        id: activeVenueId,
        organizationId: activeOrganizationId,
        venues: activeVenues,
        isLoading: venuesLoading,
        venuesError,
        venuesResolved,
        refetchVenues,
    } = useActiveVenue();
    const {
        data: users = [],
        isLoading: usersLoading,
        isError: usersError,
    } = useUsersByOrganization(activeOrganizationId);
    const createUser = useCreateUserAccount();
    const updateUser = useUpdateUser();
    const deleteUser = useDeleteUser();
    // The organization's role documents — used to resolve the default role
    // (Manager / Hostess / Staff) so staff creation/editing also writes the
    // org-scoped `roleId` assignment (in addition to the coarse `role` pivot).
    const {data: orgRoles, isLoading: rolesLoading} = useRoles(activeOrganizationId);
    const customRoles = useMemo(
        () => (orgRoles ?? []).filter(({kind}) => !kind).map(({id, name}) => ({id, name})),
        [orgRoles]
    );

    // Owners have no role document that counts. A role that can't be found (deleted, or added after
    // the roles were loaded) must not pass for plain Staff.
    const customRoleOf = useCallback(({role, roleId}: Pick<AppUser, 'role' | 'roleId'>): CustomRole | undefined => {
        if (!orgRoles || !roleId || role === 'venue_owner' || orgRoles.some(({id, kind}) => id === roleId && kind)) return undefined;

        return customRoles.find(({id}) => id === roleId) ?? {id: roleId, name: 'Unknown role'};
    }, [orgRoles, customRoles]);

    // Search text — applied live as it is typed, shared by both filter instances
    const [searchQuery, setSearchQuery] = useState('');

    // Role and venue filters — applied immediately (no split)
    const [roleFilter, setRoleFilter] = useState('');
    // Default to the currently active venue (the venue the user is working in)
    // when one is known. This is an initial default only: once the user makes
    // any manual selection (including "All venues", stored as '') it wins and
    // is never overwritten, even if the active venue resolves/changes later.
    // No venue context -> keep "All venues".
    const [venueFilter, setVenueFilter] = useState('');
    const [venueFilterTouched, setVenueFilterTouched] = useState(false);

    const defaultVenueId = useMemo(() => {
        if (!venuesResolved || !activeVenueId) return '';

        return activeVenues.some((venue) => venue.id === activeVenueId) ? activeVenueId : '';
    }, [venuesResolved, activeVenueId, activeVenues]);

    // Effective filter: user's explicit choice wins; otherwise fall back to the
    // resolved current venue. No URL/persisted venue-filter state exists on this
    // page today, so there is no other explicit selection to preserve.
    const effectiveVenueFilter = venueFilterTouched ? venueFilter : defaultVenueId;

    // Page-local presentation state. No URL/Redux state and no shared hook.
    const [page, setPage] = useState(1);

    // Mobile-only filter sheet — desktop/tablet keeps the header filter bar.
    const [filtersSheetOpen, setFiltersSheetOpen] = useState(false);

    // The sheet unmounts above sm. Clear the flag on that transition so it
    // cannot reopen itself (with a stale aria-expanded and trapped focus) when
    // the viewport returns below sm.
    useEffect(() => {
        if (!isMobile) {
            setFiltersSheetOpen(false);
        }
    }, [isMobile]);

    // Build venue name lookup map from the role-aware active venue list
    const venueNameMap = useMemo(() => {
        const map = new Map<string, string>();

        for (const v of activeVenues) {
            map.set(v.id, v.name);
        }

        return map;
    }, [activeVenues]);

    // Build user name lookup map
    const userNameMap = useMemo(() => {
        const map = new Map<string, string>();

        if (users) {
            for (const u of users) {
                map.set(u.id, `${u.firstName} ${u.lastName}`);
            }
        }

        return map;
    }, [users]);

    // Map AppUser[] → StaffMember[] for the table
    const staffMembers: StaffMember[] = useMemo(() => {
        if (!users) return [];

        return users.map((u) => ({
            id: u.id,
            firstName: u.firstName,
            lastName: u.lastName,
            email: u.email,
            phoneNumber: u.phoneNumber ?? null,
            role: u.role as StaffMember['role'],
            roleId: u.roleId,
            customRole: customRoleOf(u),
            organizationId: u.organizationId,
            venueIds: u.venueIds ?? [],
            venueNames: (u.venueIds ?? []).map((id) => venueNameMap.get(id) ?? 'Unknown venue'),
            status: u.isActive ? 'active' : 'disabled',
            createdAt: u.createdAt,
            updatedAt: u.updatedAt,
            createdBy: u.createdBy ? (userNameMap.get(u.createdBy) || u.createdBy) : '',
            updatedBy: u.updatedBy ? (userNameMap.get(u.updatedBy) || u.updatedBy) : '',
        }));
    }, [users, venueNameMap, userNameMap, customRoleOf]);

    const {staffId} = useParams<{staffId?: string}>();
    const location = useLocation();

    // Phase 2 RBAC — every staff route sits under the staff READ guard, so the
    // add / edit URLs are deep-linkable by a read-only viewer. The dialog and
    // the bounce below re-assert the finer bit: a missing CREATE/UPDATE must
    // never open a form the viewer may not submit.
    const gate = usePermissionGate();
    const {can, isBypass} = gate;
    const canCreateStaff = can('staff', PermissionAction.CREATE);
    const canUpdateStaff = can('staff', PermissionAction.UPDATE);
    const canDeleteStaff = can('staff', PermissionAction.DELETE);

    const unavailableRoles = [
        {id: 'manager', kind: 'manager' as const, permissions: {}},
        ...(orgRoles ?? []),
    ].filter((role) => !mayAssignRole(role, gate)).map(({id, kind}) => kind ?? id);

    const isAddMode = location.pathname.endsWith('/add');
    const isDetailsMode = location.pathname.endsWith('/details');
    const isEditMode = Boolean(staffId) && !isAddMode && !isDetailsMode;

    // Only an owner may change or delete an owner's account; the rules refuse anybody else.
    const canEditMember = (member: StaffMember) => canUpdateStaff && (isBypass || member.role !== 'venue_owner');

    const editingStaff = isEditMode
        ? staffMembers.find((m) => m.id === staffId)
        : undefined;

    // Someone who deep-linked an add/edit URL they may not use: bounce to the
    // list instead of rendering a form they cannot submit.
    const isForbiddenMode = (isAddMode && !canCreateStaff) ||
        (isEditMode && (editingStaff ? !canEditMember(editingStaff) : !canUpdateStaff));

    const dialogOpen = (isAddMode || isEditMode) && !isForbiddenMode;

    const detailsStaff = isDetailsMode
        ? (staffMembers.find((m) => m.id === staffId) ?? null)
        : null;

    const [errorDialog, setErrorDialog] = useState<{message: string} | null>(null);

    // Redirect away if staffId doesn't match any user
    useEffect(() => {
        if (isEditMode && !usersLoading && !editingStaff) {
            navigate('/admin/staff', {replace: true});
        }
    }, [isEditMode, usersLoading, editingStaff, navigate]);

    // Redirect away from an add/edit URL the viewer has no bit for
    useEffect(() => {
        if (isForbiddenMode) {
            navigate('/admin/staff', {replace: true});
        }
    }, [isForbiddenMode, navigate]);

    const filteredStaff = useMemo(() => {
        return staffMembers.filter((member) => {
            // Search text filter
            if (searchQuery.trim()) {
                const query = searchQuery.toLowerCase();
                const matchesSearch =
                    member.firstName.toLowerCase().includes(query) ||
                    member.lastName.toLowerCase().includes(query) ||
                    member.email.toLowerCase().includes(query);

                if (!matchesSearch) return false;
            }

            // Role filter
            if (roleFilter && getRoleKey(member) !== roleFilter) return false;

            // Venue filter
            return !(effectiveVenueFilter && !member.venueIds.includes(effectiveVenueFilter));


        });
    }, [searchQuery, roleFilter, effectiveVenueFilter, staffMembers]);

    const totalPages = Math.max(1, Math.ceil(filteredStaff.length / PAGE_SIZE));

    // Clamp during render, not in an effect: a filter change that removes the
    // current page shows the last valid page immediately instead of flashing
    // an empty slice for one frame.
    const safePage = Math.min(page, totalPages);

    const pagedStaff = filteredStaff.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

    const handleOpenDialog = useCallback(() => {
        navigate('/admin/staff/add');
    }, [navigate]);

    const openFiltersSheet = useCallback(() => setFiltersSheetOpen(true), []);
    const closeFiltersSheet = useCallback(() => setFiltersSheetOpen(false), []);

    const handleSearchChange = useCallback((nextValue: string) => {
        setSearchQuery(nextValue);
        setPage(1);
    }, []);

    const handleRoleFilterChange = useCallback((nextRole: string) => {
        setRoleFilter(nextRole);
        setPage(1);
    }, []);

    const handleVenueFilterChange = useCallback((nextVenue: string) => {
        // A manual venue selection is authoritative; do not let the initial
        // default override it (including choosing "All venues").
        setVenueFilterTouched(true);
        setVenueFilter(nextVenue);
        setPage(1);
    }, []);

    const sheetSlotProps = useFilterSheetSlotProps('staff-filters-sheet', 'staff-filters-title');

    const handleCloseDialog = useCallback(() => {
        closeRouteDialog();
        // Navigate away — dialog closes via route change. The MUI Dialog
        // exit animation plays with stale form data (same as before).
    }, [closeRouteDialog]);

    const handleEditStaff = useCallback((member: StaffMember) => {
        navigate(`/admin/staff/${member.id}/edit`);
    }, [navigate]);

    const handleViewDetails = useCallback((member: StaffMember) => {
        navigate(`/admin/staff/${member.id}/details`);
    }, [navigate]);

    const handleCreateStaff = useCallback(
        (data: CreateStaffInput) => {
            if (!user?.uid) return;

            // A custom role brings its own id. Otherwise the coarse role enum is
            // kept as the rules pivot; the org's seeded
            // default role document (if present) becomes the `roleId`
            // assignment. venue_owner is the org-admin pivot and never maps to
            // an org role document. When the org's role list isn't available
            // yet or the matching default was deleted, roleId is simply omitted.
            const resolvedRoleId = data.role === 'venue_owner'
                ? undefined
                : data.roleId ?? findDefaultRoleByKind(orgRoles, data.role as RoleKind)?.id;

            // No org resolved → the active venue has not loaded (or failed). Refusing is
            // the fail-closed answer: creating a user against the signed-in
            // user's uid as `organizationId` silently orphans them from the org.
            if (!activeOrganizationId) return;

            // Edit mode
            if (editingStaff) {
                // Written only when it changes: what this page knows about roles can be out of date.
                const keepsRole = Boolean(editingStaff.roleId) && (data.roleId ?? data.role) === getRoleKey(editingStaff);
                const input: UpdateAppUserInput = {
                    firstName: data.firstName,
                    lastName: data.lastName,
                    email: data.email,
                    phoneNumber: data.phoneNumber,
                    venueIds: data.venueIds,
                    isActive: data.isActive,
                    updatedBy: user.uid,
                    ...(keepsRole ? {} : {role: data.role as UserRole}),
                    ...(!keepsRole && resolvedRoleId ? {roleId: resolvedRoleId} : {}),
                };

                updateUser.mutate(
                    {userId: editingStaff.id, data: input},
                    {
                        onSuccess: () => {
                            closeRouteDialog();
                        },
                        onError: (err) => {
                                setErrorDialog({message: getErrorMessage(err)});
                        },
                    }
                );

                return;
            }

            // Create mode
            const input: CreateAppUserInput = {
                organizationId: activeOrganizationId,
                firstName: data.firstName,
                lastName: data.lastName,
                email: data.email,
                phoneNumber: data.phoneNumber,
                role: data.role as UserRole,
                venueIds: data.venueIds,
                isActive: data.isActive,
                createdBy: user.uid,
                ...(resolvedRoleId ? {roleId: resolvedRoleId} : {}),
            };

            createUser.mutate(
                {data: input, password: data.password},
                {
                    onSuccess: () => {
                        closeRouteDialog();
                    },
                    onError: (err) => {
                            setErrorDialog({message: getErrorMessage(err)});
                    },
                }
            );
        },
        [user, activeOrganizationId, createUser, editingStaff, updateUser, closeRouteDialog, orgRoles]
    );

    const handleDeleteStaff = useCallback(() => {
        if (!editingStaff) return;

        deleteUser.mutate(editingStaff.id, {
            onSuccess: () => {
                closeRouteDialog();
            },
            onError: (err) => {
                    setErrorDialog({message: getErrorMessage(err)});
            },
        });
    }, [editingStaff, deleteUser, closeRouteDialog]);

    const isSubmitting = createUser.isPending || updateUser.isPending;
    const isDeleting = deleteUser.isPending;

    // Without the roles, someone with a custom role would show, and be saved, as plain Staff.
    const isLoading = usersLoading || venuesLoading || rolesLoading;

    // ── Error state ──
    //
    // `venuesError` is a denied/timed-out VENUE read. The org-scoped user query
    // is disabled while the org is unknown, so it produces no error of its own —
    // which meant a failed venue read rendered the EMPTY staff list under a
    // "Failed to load users." helper, with no retry. That is a read failure
    // dressed as "No users yet". Same retryable `ErrorState` the events and
    // floor-maps pages use for a failed venue read.
    if (venuesError) {
        return (
            <Box sx={{display: 'flex', flexDirection: 'column', minHeight: {xs: ['100vh', '100dvh'], sm: ['100vh', '100dvh']}}}>
                <ErrorState
                    title='Unable to Load Venues'
                    description={"We couldn't load your venues right now. This may be a temporary issue or require additional configuration. Please try again in a moment."}
                    onRetry={refetchVenues}
                    secondaryAction={{
                        label: 'Go Back',
                        onClick: () => navigate(-1),
                    }}
                />
            </Box>
        );
    }

    // ── Loading state: header + divider + spinner, nothing else ──
    if (isLoading) {
        return (
            <PageShell>
                <PageHeader
                    title='Users'
                    helper='Manage users.'
                    onBack={() => navigate('/admin/settings')}
                    onToggleDrawer={toggleDrawer}
                />
                <LoadingSpinner />
            </PageShell>
        );
    }

    return (
        <PageShell>
            <PageHeader
                title='Users'
                helper={usersError ? 'Failed to load users.' : `Manage users · ${staffMembers.length} ${staffMembers.length === 1 ? 'user' : 'users'}`}
                onBack={() => navigate('/admin/settings')}
                onToggleDrawer={toggleDrawer}
                tools={isMobile ? (
                    <Stack
                        direction='row'
                        sx={{display: {xs: 'flex', sm: 'none'}, gap: 1.5, width: '100%', minWidth: 0}}
                    >
                        <MobileFilterButton
                                    testId='staff-filters-open'
                                    expanded={filtersSheetOpen}
                                    onClick={openFiltersSheet}
                                />
                        {canCreateStaff && (
                            <Button
                                variant='contained'
                                startIcon={<Add />}
                                onClick={handleOpenDialog}
                                sx={(t) => ({
                                    minHeight: 44,
                                    whiteSpace: 'nowrap',
                                    fontWeight: 600,
                                    borderRadius: 1.5,
                                    px: 2,
                                    background: t.palette.gradientPrimary,
                                    boxShadow: t.shadows[4],
                                    '&:hover': {
                                        background: t.palette.gradientPrimary,
                                        boxShadow: t.shadows[8],
                                    },
                                    textTransform: 'none',
                                })}
                            >
                                Add User
                            </Button>
                        )}
                    </Stack>
                ) : (
                    <StaffFilters
                        searchValue={searchQuery}
                        onSearchChange={handleSearchChange}
                        roleFilter={roleFilter}
                        onRoleFilterChange={handleRoleFilterChange}
                        customRoles={customRoles}
                        venueFilter={effectiveVenueFilter}
                        onVenueFilterChange={handleVenueFilterChange}
                        venues={activeVenues}
                        onAddUser={canCreateStaff ? handleOpenDialog : undefined}
                    />
                )}
            />

            {/* Error state — centered */}
            {usersError && (
                <Box sx={{flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', pb: {xs: MOBILE_NAV_LIFT, md: 0}}}>
                    <Container maxWidth='lg'>
                        <Box sx={{display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, textAlign: 'center'}}>
                            <Typography variant='body1'>Failed to load users. Please try again later.</Typography>
                        </Box>
                    </Container>
                </Box>
            )}

            {/* Empty state — no users yet — centered */}
            {!usersError && staffMembers.length === 0 && (
                <Box sx={{flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', pb: {xs: MOBILE_NAV_LIFT, md: 0}}}>
                    <Container maxWidth='lg'>
                        <Box sx={{display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, textAlign: 'center'}}>
                            <PeopleOutlined sx={{fontSize: 48, color: 'text.disabled', opacity: 0.5}} />
                            <Typography variant='h6' sx={{fontWeight: 600}}>No users yet</Typography>
                            <Typography variant='body2' color='text.disabled'>Add your first user to manage venue access.</Typography>
                        </Box>
                    </Container>
                </Box>
            )}

            {/* Empty search results — centered, matches other pages */}
            {!usersError && staffMembers.length > 0 && filteredStaff.length === 0 && (
                <Box sx={{flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', pb: {xs: MOBILE_NAV_LIFT, md: 0}}}>
                    <Container maxWidth='lg'>
                        <EmptyListMessage icon={<SearchOffOutlined sx={{fontSize: 64, color: 'text.disabled', opacity: 0.4}} />} title='No users found.' description={<>Try adjusting your search or filters to find staff.</>} />
                    </Container>
                </Box>
            )}

            {/* Data — cards on mobile, table on desktop/tablet — scrollable */}
            {!usersError && filteredStaff.length > 0 && (
                <PageScrollArea>
                    {isMobile ? (
                        <Stack spacing={1.5} sx={{mb: 2}}>
                            {pagedStaff.map((member) => (
                                <StaffCard key={member.id} member={member} onEdit={canEditMember(member) ? handleEditStaff : undefined} onViewDetails={handleViewDetails} />
                            ))}
                        </Stack>
                    ) : (
                        <StaffTable staff={pagedStaff} onEditStaff={canUpdateStaff ? handleEditStaff : undefined} canEditStaff={canEditMember} onViewDetails={handleViewDetails} />
                    )}
                    <ListPagination
                        total={filteredStaff.length}
                        noun='user'
                        paging={{page: safePage, pageSize: PAGE_SIZE, label: 'Staff pagination', onChange: setPage}}
                    />
                </PageScrollArea>
            )}

            {/* Mobile filter bottom sheet — the only filter instance at <sm */}
            {isMobile && (
                <SwipeableDrawer
                    anchor='bottom'
                    disableDiscovery
                    disableSwipeToOpen
                    open={filtersSheetOpen}
                    onClose={closeFiltersSheet}
                    onOpen={noopSheetOpen}
                    slotProps={sheetSlotProps}
                >
                    <Box sx={{bgcolor: 'backgroundSurface', px: 2.5, pt: 2, pb: 2, flexShrink: 0}}>
                        <Box sx={{display: 'flex', justifyContent: 'center', mb: 1.5}}>
                            <Box
                                aria-hidden
                                sx={{width: 48, height: 5, borderRadius: theme.shape.borderRadius, bgcolor: 'divider'}}
                            />
                        </Box>
                        <Stack direction='row' sx={{justifyContent: 'space-between', alignItems: 'flex-start'}}>
                            <Typography id='staff-filters-title' variant='h6' sx={{fontWeight: 700}}>Staff Filters</Typography>
                            <IconButton
                                aria-label='Close filters'
                                onClick={closeFiltersSheet}
                                sx={{color: 'text.secondary', mt: -0.5, minWidth: 44, minHeight: 44}}
                            >
                                <CloseRounded />
                            </IconButton>
                        </Stack>
                    </Box>
                    <Box sx={{bgcolor: 'backgroundSurface', p: 2, mb: 7, overflowY: 'auto', minHeight: 0, flex: 1}}>
                        <Box>
                            <StaffFilters
                                searchValue={searchQuery}
                                onSearchChange={handleSearchChange}
                                roleFilter={roleFilter}
                                onRoleFilterChange={handleRoleFilterChange}
                                customRoles={customRoles}
                                venueFilter={effectiveVenueFilter}
                                onVenueFilterChange={handleVenueFilterChange}
                                venues={activeVenues}
                                showAddUser={false}
                                sheetMode
                                onAddUser={undefined}
                            />
                        </Box>
                    </Box>
                </SwipeableDrawer>
            )}

            {/* Mobile bottom navigation */}
            {isMobile && (
                <MobileBottomNav
                    value={null}
                    isMenuActive={isDrawerOpen}
                    onChange={handleMobileNavChange}
                />
            )}

            {/* Create/Edit Staff Dialog — venue options from Firestore */}
            <CreateStaffDialog
                open={dialogOpen}
                onClose={handleCloseDialog}
                onSubmit={handleCreateStaff}
                isSubmitting={isSubmitting}
                venues={activeVenues}
                venuesError={venuesError}
                customRoles={customRoles}
                unavailableRoles={unavailableRoles}
                staff={editingStaff}
                roleLocked={!isBypass && Boolean(editingStaff) && editingStaff?.id === user?.uid}
                onDelete={canDeleteStaff ? handleDeleteStaff : undefined}
                isDeleting={isDeleting}
            />

            {/* Staff Details Modal */}
            <StaffDetailsModal
                open={Boolean(detailsStaff)}
                onClose={closeRouteDialog}
                staff={detailsStaff ?? null}
            />

            {/* Error dialog for mutation failures */}
            <ErrorDialog
                open={errorDialog !== null}
                message={errorDialog?.message ?? ''}
                onCancel={() => setErrorDialog(null)}
                onBackToPage={() => {
                    setErrorDialog(null);
                    navigate('/venues');
                }}
            />
        </PageShell>
    );
}

export default StaffPage;
