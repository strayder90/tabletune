import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {useLocation, useNavigate, useParams} from 'react-router-dom';
import {
    Box,
    Container,
    Stack,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import {PeopleOutlined, SearchOffOutlined} from '@mui/icons-material';

import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import PageHeader from '@modules/app/components/PageHeader';
import PageScrollArea from '@modules/app/components/PageScrollArea';
import PageShell from '@modules/app/components/PageShell';
import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useVenuesByOwner} from '@/hooks/venues.hooks';
import {useUsersByOrganization, useCreateUserAccount, useUpdateUser, useDeleteUser} from '@/hooks/users.hooks';
import {useRoles} from '@/hooks/roles.hooks';
import {findDefaultRoleByKind} from '@/services/roles';
import type {CreateAppUserInput, RoleKind, UpdateAppUserInput, UserRole} from '@/types/firestore';
import {MOBILE_NAV_LIFT} from '@utils/layout/constants';
import ErrorDialog from '@modules/app/components/ErrorDialog';
import {getErrorMessage} from '@modules/app/utils/errorMessages';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {useDashboardView} from '@modules/dashboard/hooks/useDashboardView';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import type {CreateStaffInput, StaffMember, StaffRole} from '@modules/staff/types';
import StaffCard from '@modules/staff/components/StaffCard';
import StaffDetailsModal from '@modules/staff/components/StaffDetailsModal';
import StaffFilters from '@modules/staff/components/StaffFilters';
import StaffTable from '@modules/staff/components/StaffTable';
import CreateStaffDialog from '@modules/staff/components/CreateStaffDialog';


function StaffPage(): React.JSX.Element {
    const navigate = useNavigate();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const {mobileSection, setMobileSection} = useDashboardView();
    const {isDrawerOpen, toggleDrawer, closeDrawer} = useDrawer();
    const user = useAppSelector(selectUser);
    const {data: venues, isLoading: venuesLoading, isError: venuesError} = useVenuesByOwner(user?.uid);
    const {
        data: users = [],
        isLoading: usersLoading,
        isError: usersError,
    } = useUsersByOrganization(user?.uid);
    const createUser = useCreateUserAccount();
    const updateUser = useUpdateUser();
    const deleteUser = useDeleteUser();
    // The organization's role documents — used to resolve the default role
    // (Manager / Hostess / Staff) so staff creation/editing also writes the
    // org-scoped `roleId` assignment (in addition to the coarse `role` pivot).
    const {data: orgRoles} = useRoles(user?.uid);

    // Search text — input/applied split
    const [inputSearch, setInputSearch] = useState('');
    const [appliedSearch, setAppliedSearch] = useState('');

    // Role and venue filters — applied immediately (no split)
    const [roleFilter, setRoleFilter] = useState<StaffRole | ''>('');
    const [venueFilter, setVenueFilter] = useState('');

    // Build venue name lookup map
    const venueNameMap = useMemo(() => {
        const map = new Map<string, string>();

        if (venues) {
            for (const v of venues) {
                map.set(v.id, v.name);
            }
        }

        return map;
    }, [venues]);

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
            role: u.role as StaffMember['role'],
            organizationId: u.organizationId,
            venueIds: u.venueIds ?? [],
            venueNames: (u.venueIds ?? []).map((id) => venueNameMap.get(id) ?? 'Unknown venue'),
            status: u.isActive ? 'active' : 'disabled',
            createdAt: u.createdAt,
            updatedAt: u.updatedAt,
            createdBy: u.createdBy ? (userNameMap.get(u.createdBy) || u.createdBy) : '',
            updatedBy: u.updatedBy ? (userNameMap.get(u.updatedBy) || u.updatedBy) : '',
        }));
    }, [users, venueNameMap, userNameMap]);

    const {staffId} = useParams<{staffId?: string}>();
    const location = useLocation();

    const isAddMode = location.pathname.endsWith('/add');
    const isDetailsMode = location.pathname.endsWith('/details');
    const isEditMode = Boolean(staffId) && !isAddMode && !isDetailsMode;

    const dialogOpen = isAddMode || isEditMode;

    const editingStaff = isEditMode
        ? staffMembers.find((m) => m.id === staffId)
        : undefined;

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

    const filteredStaff = useMemo(() => {
        return staffMembers.filter((member) => {
            // Search text filter
            if (appliedSearch.trim()) {
                const query = appliedSearch.toLowerCase();
                const matchesSearch =
                    member.firstName.toLowerCase().includes(query) ||
                    member.lastName.toLowerCase().includes(query) ||
                    member.email.toLowerCase().includes(query);

                if (!matchesSearch) return false;
            }

            // Role filter
            if (roleFilter && member.role !== roleFilter) return false;

            // Venue filter
            return !(venueFilter && !member.venueIds.includes(venueFilter));


        });
    }, [appliedSearch, roleFilter, venueFilter, staffMembers]);

    const handleOpenDialog = useCallback(() => {
        navigate('/admin/staff/add');
    }, [navigate]);

    const handleCloseDialog = useCallback(() => {
        navigate('/admin/staff');
        // Navigate away — dialog closes via route change. The MUI Dialog
        // exit animation plays with stale form data (same as before).
    }, [navigate]);

    const handleEditStaff = useCallback((member: StaffMember) => {
        navigate(`/admin/staff/${member.id}/edit`);
    }, [navigate]);

    const handleViewDetails = useCallback((member: StaffMember) => {
        navigate(`/admin/staff/${member.id}/details`);
    }, [navigate]);

    const handleCreateStaff = useCallback(
        (data: CreateStaffInput) => {
            if (!user?.uid) return;

            // The coarse role enum is kept as the rules pivot; the org's seeded
            // default role document (if present) becomes the `roleId`
            // assignment. venue_owner is the org-admin pivot and never maps to
            // an org role document. When the org's role list isn't available
            // yet or the matching default was deleted, roleId is simply omitted.
            const resolvedRoleId = data.role === 'venue_owner'
                ? undefined
                : findDefaultRoleByKind(orgRoles, data.role as RoleKind)?.id;

            // Edit mode
            if (editingStaff) {
                const input: UpdateAppUserInput = {
                    firstName: data.firstName,
                    lastName: data.lastName,
                    email: data.email,
                    role: data.role as UserRole,
                    venueIds: data.venueIds,
                    isActive: data.isActive,
                    updatedBy: user.uid,
                    ...(resolvedRoleId ? {roleId: resolvedRoleId} : {}),
                };

                updateUser.mutate(
                    {userId: editingStaff.id, data: input},
                    {
                        onSuccess: () => {
                            navigate('/admin/staff');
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
                organizationId: user.uid,
                firstName: data.firstName,
                lastName: data.lastName,
                email: data.email,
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
                        navigate('/admin/staff');
                    },
                    onError: (err) => {
                            setErrorDialog({message: getErrorMessage(err)});
                    },
                }
            );
        },
        [user, createUser, editingStaff, updateUser, navigate, orgRoles]
    );

    const handleDeleteStaff = useCallback(() => {
        if (!editingStaff) return;

        deleteUser.mutate(editingStaff.id, {
            onSuccess: () => {
                navigate('/admin/staff');
            },
            onError: (err) => {
                    setErrorDialog({message: getErrorMessage(err)});
            },
        });
    }, [editingStaff, deleteUser, navigate]);

    const isSubmitting = createUser.isPending || updateUser.isPending;
    const isDeleting = deleteUser.isPending;

    const isLoading = usersLoading || venuesLoading;

    // ── Loading state: header + divider + spinner, nothing else ──
    if (isLoading) {
        return (
            <PageShell>
                <PageHeader
                    title='Users'
                    helper='Manage users.'
                    onBack={() => navigate(-1)}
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
                helper={usersError ? 'Failed to load users.' : `Manage users - ${staffMembers.length} ${staffMembers.length === 1 ? 'user' : 'users'}`}
                onBack={() => navigate(-1)}
                onToggleDrawer={toggleDrawer}
                tools={(
                    <StaffFilters
                        searchValue={inputSearch}
                        onSearchChange={setInputSearch}
                        roleFilter={roleFilter}
                        onRoleFilterChange={setRoleFilter}
                        venueFilter={venueFilter}
                        onVenueFilterChange={setVenueFilter}
                        venues={venues?.map(v => ({id: v.id, name: v.name})) ?? []}
                        onAddUser={handleOpenDialog}
                        onSearchApply={() => setAppliedSearch(inputSearch)}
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
                        <Box sx={{display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, textAlign: 'center'}}>
                            <SearchOffOutlined sx={{fontSize: 64, color: 'text.disabled', opacity: 0.4}} />
                            <Typography sx={(theme) => ({fontSize: '18px', fontWeight: 600, color: theme.palette.text.secondary})}>
                                No users found.
                            </Typography>
                            <Typography sx={(theme) => ({fontSize: '14px', color: theme.palette.textMuted, textAlign: 'center', maxWidth: '320px'})}>
                                Try adjusting your search or filters to find staff.
                            </Typography>
                        </Box>
                    </Container>
                </Box>
            )}

            {/* Data — cards on mobile, table on desktop/tablet — scrollable */}
            {!usersError && filteredStaff.length > 0 && (
                <PageScrollArea>
                    {isMobile ? (
                        <Stack spacing={1.5} sx={{mb: 2}}>
                            {filteredStaff.map((member) => (
                                <StaffCard key={member.id} member={member} onEdit={handleEditStaff} onViewDetails={handleViewDetails} />
                            ))}
                        </Stack>
                    ) : (
                        <StaffTable staff={filteredStaff} onEditStaff={handleEditStaff} onViewDetails={handleViewDetails} />
                    )}
                </PageScrollArea>
            )}

            {/* Mobile bottom navigation */}
            {isMobile && (
                <MobileBottomNav
                    value={mobileSection}
                    isMenuActive={isDrawerOpen}
                    onChange={(newValue) => {
                        if (newValue === 'menu') {
                            toggleDrawer();
                        } else if (newValue === 'overview') {
                            closeDrawer();
                            setMobileSection(newValue);
                            navigate('/dashboard');
                        } else if (newValue === 'events') {
                            closeDrawer();
                            setMobileSection(newValue);
                            navigate('/operations/events');
                        } else if (newValue === 'reservations') {
                            closeDrawer();
                            setMobileSection(newValue);
                            navigate('/operations/reservations');
                        }
                    }}
                />
            )}

            {/* Create/Edit Staff Dialog — venue options from Firestore */}
            <CreateStaffDialog
                open={dialogOpen}
                onClose={handleCloseDialog}
                onSubmit={handleCreateStaff}
                isSubmitting={isSubmitting}
                venues={venues?.map(v => ({id: v.id, name: v.name}))}
                venuesError={venuesError}
                staff={editingStaff}
                onDelete={handleDeleteStaff}
                isDeleting={isDeleting}
            />

            {/* Staff Details Modal */}
            <StaffDetailsModal
                open={Boolean(detailsStaff)}
                onClose={() => navigate('/admin/staff')}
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
