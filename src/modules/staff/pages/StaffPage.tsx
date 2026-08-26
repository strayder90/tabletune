import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {useLocation, useNavigate, useParams} from 'react-router-dom';
import {
    Box,
    Stack,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import {PeopleOutlined} from '@mui/icons-material';

import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import PageHeader from '@modules/app/components/PageHeader';
import PageScrollArea from '@modules/app/components/PageScrollArea';
import PageShell from '@modules/app/components/PageShell';
import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useVenuesByOwner} from '@/hooks/venues.hooks';
import {useUsersByOrganization, useCreateUserAutoId, useUpdateUser, useDeleteUser} from '@/hooks/users.hooks';
import type {CreateAppUserInput, UpdateAppUserInput, UserRole} from '@/types/firestore';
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
    const {data: venues, isLoading: venuesLoading} = useVenuesByOwner(user?.uid);
    const {
        data: users = [],
        isLoading: usersLoading,
        isError: usersError,
    } = useUsersByOrganization(user?.uid);
    const createUser = useCreateUserAutoId();
    const updateUser = useUpdateUser();
    const deleteUser = useDeleteUser();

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
            venueId: u.venueIds?.[0] ?? '',
            venueName: venueNameMap.get(u.venueIds?.[0] ?? '') ?? '',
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
            return !(venueFilter && member.venueId !== venueFilter);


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
        navigate(`/admin/staff/${member.id}`);
    }, [navigate]);

    const handleViewDetails = useCallback((member: StaffMember) => {
        navigate(`/admin/staff/${member.id}/details`);
    }, [navigate]);

    const handleCreateStaff = useCallback(
        (data: CreateStaffInput) => {
            if (!user?.uid) return;

            // Edit mode
            if (editingStaff) {
                const input: UpdateAppUserInput = {
                    firstName: data.firstName,
                    lastName: data.lastName,
                    email: data.email,
                    role: data.role as UserRole,
                    venueIds: [data.venueId],
                    isActive: data.isActive,
                    updatedBy: user.uid,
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
                venueIds: [data.venueId],
                isActive: data.isActive,
                createdBy: user.uid,
            };

            createUser.mutate(input, {
                onSuccess: () => {
                    navigate('/admin/staff');
                },
                onError: (err) => {
                        setErrorDialog({message: getErrorMessage(err)});
                },
            });
        },
        [user, createUser, editingStaff, updateUser, navigate]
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

            {/* Scrollable content */}
            <PageScrollArea>
                    {/* Error state */}
                    {usersError && (
                        <Box sx={{textAlign: 'center', py: 6, color: 'text.secondary'}}>
                            <Typography variant='body1'>Failed to load users. Please try again later.</Typography>
                        </Box>
                    )}

                    {/* Empty state — data loaded but no users yet */}
                    {!usersError && staffMembers.length === 0 && (
                        <Box sx={{display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: 8, color: 'text.secondary'}}>
                            <PeopleOutlined sx={{fontSize: 48, mb: 2, opacity: 0.5}}/>
                            <Typography variant='h6' sx={{fontWeight: 600, mb: 0.5}}>No users yet</Typography>
                            <Typography variant='body2' color='text.disabled'>Add your first user to manage venue access.</Typography>
                        </Box>
                    )}

                    {/* Empty search results */}
                    {!usersError && staffMembers.length > 0 && filteredStaff.length === 0 && (
                        <Box sx={{textAlign: 'center', py: 6, color: 'text.secondary'}}>
                            <Typography variant='body1'>No users match your search.</Typography>
                        </Box>
                    )}

                    {/* Data — cards on mobile, table on desktop/tablet */}
                    {!usersError && filteredStaff.length > 0 && (
                        isMobile ? (
                            <Stack spacing={1.5} sx={{mb: 2}}>
                                {filteredStaff.map((member) => (
                                    <StaffCard key={member.id} member={member} onEdit={handleEditStaff} onViewDetails={handleViewDetails} />
                                ))}
                            </Stack>
                        ) : (
                            <StaffTable staff={filteredStaff} onEditStaff={handleEditStaff} onViewDetails={handleViewDetails} />
                        )
                    )}
                </PageScrollArea>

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
