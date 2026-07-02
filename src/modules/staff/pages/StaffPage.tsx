import React, {useCallback, useMemo, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {
    Box,
    Button,
    Container,
    LinearProgress,
    Stack,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import {Add, HomeOutlined, PeopleOutlined} from '@mui/icons-material';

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

import type {CreateStaffInput, StaffMember, StaffRole} from '../types';
import StaffCard from '../components/StaffCard';
import StaffDetailsModal from '../components/StaffDetailsModal';
import StaffFilters from '../components/StaffFilters';
import StaffTable from '../components/StaffTable';
import CreateStaffDialog from '../components/CreateStaffDialog';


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

    // Filter state — input (before search is clicked)
    const [inputSearch, setInputSearch] = useState('');
    const [inputRole, setInputRole] = useState<StaffRole | ''>('');
    const [inputVenue, setInputVenue] = useState('');

    // Applied state — computed after search is triggered
    const [appliedSearch, setAppliedSearch] = useState('');
    const [appliedRole, setAppliedRole] = useState<StaffRole | ''>('');
    const [appliedVenue, setAppliedVenue] = useState('');

    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingStaff, setEditingStaff] = useState<StaffMember | undefined>(undefined);
    const [detailsStaff, setDetailsStaff] = useState<StaffMember | undefined>(undefined);
    const [errorDialog, setErrorDialog] = useState<{message: string} | null>(null);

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
            if (appliedRole && member.role !== appliedRole) return false;

            // Venue filter
            return !(appliedVenue && member.venueId !== appliedVenue);


        });
    }, [appliedSearch, appliedRole, appliedVenue, staffMembers]);

    const handleOpenDialog = useCallback(() => {
        setEditingStaff(undefined);
        setDialogOpen(true);
    }, []);

    const handleCloseDialog = useCallback(() => {
        setDialogOpen(false);
        setEditingStaff(undefined);
    }, []);

    const handleEditStaff = useCallback((member: StaffMember) => {
        setEditingStaff(member);
        setDialogOpen(true);
    }, []);

    const handleViewDetails = useCallback((member: StaffMember) => {
        setDetailsStaff(member);
    }, []);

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
                            setDialogOpen(false);
                            setEditingStaff(undefined);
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
                    setDialogOpen(false);
                },
                onError: (err) => {
                        setErrorDialog({message: getErrorMessage(err)});
                },
            });
        },
        [user, createUser, editingStaff, updateUser]
    );

    const handleSearch = useCallback(() => {
        setAppliedSearch(inputSearch);
        setAppliedRole(inputRole);
        setAppliedVenue(inputVenue);
    }, [inputSearch, inputRole, inputVenue]);

    const handleResetFilters = useCallback(() => {
        setInputSearch('');
        setInputRole('');
        setInputVenue('');
        setAppliedSearch('');
        setAppliedRole('');
        setAppliedVenue('');
    }, []);

    const handleDeleteStaff = useCallback(() => {
        if (!editingStaff) return;

        deleteUser.mutate(editingStaff.id, {
            onSuccess: () => {
                setDialogOpen(false);
                setEditingStaff(undefined);
            },
            onError: (err) => {
                    setErrorDialog({message: getErrorMessage(err)});
            },
        });
    }, [editingStaff, deleteUser]);

    const isSubmitting = createUser.isPending || updateUser.isPending;
    const isDeleting = deleteUser.isPending;

    const isLoading = usersLoading || venuesLoading;

    return (
        <Box
            sx={{
                minHeight: '100vh',
                pb: {xs: 7, md: 0},
                background: 'radial-gradient(ellipse at 50% 0%, rgba(91, 140, 255, 0.03) 0%, transparent 60%)',
            }}
        >
            <Container maxWidth='lg' sx={{py: {xs: 3, md: 4}}}>
                {/* Header */}
                <Box
                    sx={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        mb: 3,
                    }}
                >
                    <Box>
                        <Typography
                            variant='h4'
                            sx={{
                                fontWeight: 700,
                                fontSize: {xs: '1.5rem', md: '1.75rem'},
                                letterSpacing: '-0.02em',
                            }}
                        >
                            Users
                        </Typography>
                        <Typography variant='body2' color='text.secondary' sx={{mt: 0.25}}>
                            {isLoading
                                ? 'Loading...'
                                : `${staffMembers.length} ${staffMembers.length === 1 ? 'user' : 'users'}`}
                        </Typography>
                    </Box>
                    <Box sx={{display: 'flex', gap: 1.5, alignItems: 'center'}}>
                        <Button
                            variant='contained'
                            size='medium'
                            startIcon={<HomeOutlined/>}
                            onClick={() => navigate('/dashboard')}
                            sx={{
                                display: {xs: 'none', md: 'inline-flex'},
                                textTransform: 'none',
                                fontWeight: 600,
                                borderRadius: 1.5,
                                px: 2.5,
                                background: 'linear-gradient(135deg, #5B8CFF 0%, #7C5CFC 100%)',
                                boxShadow: '0 4px 16px rgba(91, 140, 255, 0.25)',
                                '&:hover': {
                                    background: 'linear-gradient(135deg, #4A7AE8 0%, #6B4BEB 100%)',
                                    boxShadow: '0 6px 20px rgba(91, 140, 255, 0.35)',
                                },
                            }}
                        >
                            Dashboard
                        </Button>
                        <Button
                            variant='contained'
                            size='medium'
                            startIcon={<Add/>}
                            onClick={handleOpenDialog}
                            sx={{
                                display: {xs: 'none', md: 'inline-flex'},
                                whiteSpace: 'nowrap',
                                fontWeight: 600,
                                borderRadius: 1.5,
                                px: 2.5,
                                background: 'linear-gradient(135deg, #5B8CFF 0%, #7C5CFC 100%)',
                                boxShadow: '0 4px 16px rgba(91, 140, 255, 0.25)',
                                '&:hover': {
                                    background: 'linear-gradient(135deg, #4A7AE8 0%, #6B4BEB 100%)',
                                    boxShadow: '0 6px 20px rgba(91, 140, 255, 0.35)',
                                },
                                textTransform: 'none' as const,
                            }}
                        >
                            Add User
                        </Button>
                    </Box>
                </Box>

                {/* Filters */}
                <StaffFilters
                    searchValue={inputSearch}
                    onSearchChange={setInputSearch}
                    roleFilter={inputRole}
                    onRoleFilterChange={setInputRole}
                    venueFilter={inputVenue}
                    onVenueFilterChange={setInputVenue}
                    venues={venues?.map(v => ({id: v.id, name: v.name})) ?? []}
                    onSearch={handleSearch}
                    onReset={handleResetFilters}
                    onAddUser={handleOpenDialog}
                />

                {/* Loading indicator */}
                {isLoading && (
                    <Box sx={{width: '100%', my: 4}}>
                        <LinearProgress/>
                    </Box>
                )}

                {/* Error state */}
                {usersError && !isLoading && (
                    <Box
                        sx={{
                            textAlign: 'center',
                            py: 6,
                            color: 'text.secondary',
                        }}
                    >
                        <Typography variant='body1'>
                            Failed to load users. Please try again later.
                        </Typography>
                    </Box>
                )}

                {/* Empty state — data loaded but no users yet */}
                {!isLoading && !usersError && staffMembers.length === 0 && (
                    <Box
                        sx={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            py: 8,
                            color: 'text.secondary',
                        }}
                    >
                        <PeopleOutlined sx={{fontSize: 48, mb: 2, opacity: 0.5}}/>
                        <Typography variant='h6' sx={{fontWeight: 600, mb: 0.5}}>
                            No users yet
                        </Typography>
                        <Typography variant='body2' color='text.disabled'>
                            Add your first user to manage venue access.
                        </Typography>
                    </Box>
                )}

                {/* Empty search results */}
                {!isLoading && !usersError && staffMembers.length > 0 && filteredStaff.length === 0 && (
                    <Box
                        sx={{
                            textAlign: 'center',
                            py: 6,
                            color: 'text.secondary',
                        }}
                    >
                        <Typography variant='body1'>
                            No users match your search.
                        </Typography>
                    </Box>
                )}

                {/* Data — cards on mobile, table on desktop/tablet */}
                {!isLoading && !usersError && filteredStaff.length > 0 && (
                    isMobile ? (
                        <Stack spacing={1.5} sx={{mb: 2}}>
                            {filteredStaff.map((member) => (
                                <StaffCard key={member.id} member={member} onEdit={handleEditStaff} onViewDetails={handleViewDetails} />
                            ))}
                        </Stack>
                    ) : (
                        <StaffTable staff={filteredStaff} onEditStaff={handleEditStaff} />
                    )
                )}

                {/* Table also shown when search has results while data is loaded — already covered above */}
            </Container>

            {/* Mobile bottom navigation */}
            {isMobile && (
                <MobileBottomNav
                    value={mobileSection}
                    isMenuActive={isDrawerOpen}
                    onChange={(newValue) => {
                        if (newValue === 'menu') {
                            toggleDrawer();
                        } else {
                            closeDrawer();
                            setMobileSection(newValue);
                            navigate('/dashboard');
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
                onClose={() => setDetailsStaff(undefined)}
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
        </Box>
    );
}

export default StaffPage;
