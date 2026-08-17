import React, {useCallback, useMemo, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {
    Alert,
    Box,
    Button,
    CircularProgress,
    Container,
    Divider,
    Grid,
    IconButton,
    Stack,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import {Add, ArrowBackRounded, MenuOutlined, ShieldOutlined} from '@mui/icons-material';

import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useRoles} from '@/hooks/roles.hooks';
import {usePermissions} from '@/hooks/permissions.hooks';
import {useUsersByOrganization} from '@/hooks/users.hooks';
import ErrorDialog from '@modules/app/components/ErrorDialog';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {MOBILE_NAV_LIFT, MOBILE_NAV_LIFT_FALLBACK} from '@utils/layout/constants';
import {useDashboardView} from '@modules/dashboard/hooks/useDashboardView';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {useRoleSeed} from '@/modules/permissions/hooks/useRoleSeed';
import {usePermissionsCrud} from '@/modules/permissions/hooks/usePermissionsCrud';
import {deriveRoleStats, filterRolesBySearch} from '@/modules/permissions/utils/roleStats';
import type {PermissionsTab} from '@/modules/permissions/types';
import PermissionsStatCards from '@/modules/permissions/components/PermissionsStatCards';
import PermissionsTabs from '@/modules/permissions/components/PermissionsTabs';
import RolesSearch from '@/modules/permissions/components/RolesSearch';
import RoleCard from '@/modules/permissions/components/RoleCard';
import PermissionCatalogTab from '@/modules/permissions/components/PermissionCatalogTab';
import RoleFormDialog from '@/modules/permissions/components/RoleFormDialog';
import DeleteRoleDialog from '@/modules/permissions/components/DeleteRoleDialog';
import ResetRoleDialog from '@/modules/permissions/components/ResetRoleDialog';
import AddRoundedIcon from '@mui/icons-material/AddRounded';

function PermissionsPage(): React.JSX.Element {
    const navigate = useNavigate();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const {mobileSection, setMobileSection} = useDashboardView();
    const {isDrawerOpen, toggleDrawer, closeDrawer} = useDrawer();
    const user = useAppSelector(selectUser);

    const {isSeeding, seedError} = useRoleSeed();
    const {
        data: roles,
        isLoading: rolesLoading,
        isError: rolesError,
    } = useRoles(user?.uid);
    const {
        data: permissions = [],
        isLoading: permissionsLoading,
        isError: permissionsError,
    } = usePermissions();
    const {
        data: users = [],
        isLoading: usersLoading,
        isError: usersError,
    } = useUsersByOrganization(user?.uid);

    const [activeTab, setActiveTab] = useState<PermissionsTab>('roles');
    const [rolesSearch, setRolesSearch] = useState('');

    const crud = usePermissionsCrud(user?.uid, roles, users, usersLoading, usersError);

    const stats = useMemo(
        () => deriveRoleStats(roles ?? [], permissions, users),
        [roles, permissions, users]
    );

    const filteredRoles = useMemo(
        () => filterRolesBySearch(roles ?? [], rolesSearch),
        [roles, rolesSearch]
    );

    // Users-query failures degrade gracefully (assignment counts read 0 and
    // the delete-guard treats them as blocked) instead of blanking the page —
    // only roles/permissions failures gate the page.
    const isLoading = rolesLoading || permissionsLoading;
    const isError = rolesError || permissionsError;

    const handleRoleCardEdit = useCallback(
        (role: Parameters<typeof crud.openEditForm>[0]) => {
            crud.openEditForm(role);
        },
        [crud]
    );

    const {editTarget} = crud;

    return (
        <Box sx={{display: 'flex', flexDirection: 'column', height: '100dvh', overflow: 'hidden', background: 'radial-gradient(ellipse at 50% 0%, rgba(91, 140, 255, 0.03) 0%, transparent 60%)'}}>
            {/* Fixed header section */}
            <Box sx={{flexShrink: 0}}>
                <Container maxWidth='lg' sx={{pt: {xs: 'calc(24px + env(safe-area-inset-top))', md: 4}}}>
                    <Box sx={{display: 'flex', alignItems: 'center', mb: 3, gap: 1}}>
                        <IconButton onClick={() => navigate(-1)} sx={{color: 'text.secondary'}} aria-label='Go back'>
                            <ArrowBackRounded />
                        </IconButton>
                        <Box sx={{flex: 1}}>
                            <Typography variant='h4' sx={{fontWeight: 700, fontSize: {xs: '1.35rem', md: '1.75rem'}, letterSpacing: '-0.02em'}}>
                                Roles &amp; Permissions
                            </Typography>
                            <Typography variant='body1' sx={{color: 'rgba(255, 255, 255, 0.25)', mt: 0.25}}>
                                Manage user roles and permissions.
                            </Typography>
                        </Box>
                        <IconButton onClick={toggleDrawer} sx={{display: {xs: 'none', md: 'inline-flex'}, color: 'text.secondary'}} aria-label='Open navigation'>
                            <MenuOutlined />
                        </IconButton>
                    </Box>
                </Container>
                <Container maxWidth='lg'>
                    <Divider sx={{mb: 2, borderColor: 'rgba(255, 255, 255, 0.08)'}} />
                </Container>
                <Container maxWidth='lg'>
                    <PermissionsStatCards stats={stats} isLoading={isLoading} />
                </Container>
            </Box>

            {/* Scrollable content */}
            <Box sx={{flex: 1, overflowY: 'auto', pb: {xs: [MOBILE_NAV_LIFT_FALLBACK, MOBILE_NAV_LIFT], md: 0}}}>
                <Container maxWidth='lg' sx={{pb: {xs: 2, md: 3}}}>
                    <Box sx={{mt: 2, mb: 1}}>
                        <PermissionsTabs value={activeTab} onChange={setActiveTab} />
                    </Box>

                    {seedError && (
                        <Alert severity='error' sx={{mb: 2}}>
                            Failed to seed default roles and permissions: {seedError}
                        </Alert>
                    )}

                    {activeTab === 'roles' ? (
                        <>
                            {/* Toolbar — search + add button */}
                            <Stack
                                direction={{xs: 'column', sm: 'row'}}
                                spacing={1.5}
                                sx={{alignItems: {xs: 'stretch', sm: 'center'}, justifyContent: 'space-between', mb: 2}}
                            >
                                <RolesSearch value={rolesSearch} onChange={setRolesSearch} />
                                <Button
                                    variant='contained'
                                    size='medium'
                                    onClick={crud.openCreateForm}
                                    sx={{
                                        whiteSpace: 'nowrap',
                                        fontWeight: 600,
                                        borderRadius: 1.5,
                                        px: {xs: 0, md: 2.5},
                                        minWidth: {xs: 44, md: 'auto'},
                                        height: {xs: 44, md: 'auto'},
                                        flexShrink: 0,
                                        ml: 'auto',
                                        background: 'linear-gradient(135deg, #5B8CFF 0%, #7C5CFC 100%)',
                                        boxShadow: '0 4px 16px rgba(91, 140, 255, 0.25)',
                                        '&:hover': {
                                            background: 'linear-gradient(135deg, #4A7AE8 0%, #6B4BEB 100%)',
                                            boxShadow: '0 6px 20px rgba(91, 140, 255, 0.35)',
                                        },
                                        textTransform: 'none' as const,
                                    }}
                                >
                                    <Box
                                        component='span'
                                        sx={{
                                            display: {xs: 'none', md: 'inline-flex'},
                                            alignItems: 'center',
                                            gap: 1,
                                        }}
                                    >
                                        <AddRoundedIcon sx={{fontSize: '22px'}} />
                                        Add Role
                                    </Box>
                                    <AddRoundedIcon
                                        sx={{
                                            display: {xs: 'block', md: 'none'},
                                            fontSize: '24px',
                                            m: 0,
                                        }}
                                    />
                                </Button>
                            </Stack>

                            {isLoading && (
                                <Box sx={{display: 'flex', justifyContent: 'center', my: 4}}>
                                    <CircularProgress size={40} sx={{color: 'primary.main'}} />
                                </Box>
                            )}

                            {isError && !isLoading && (
                                <Box sx={{textAlign: 'center', py: 6, color: 'text.secondary'}}>
                                    <Typography variant='body1'>Failed to load roles and permissions. Please try again later.</Typography>
                                </Box>
                            )}

                            {!isLoading && !isError && (roles?.length ?? 0) === 0 && (
                                <Box sx={{display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: 8, color: 'text.secondary'}}>
                                    <ShieldOutlined sx={{fontSize: 48, mb: 2, opacity: 0.5}} />
                                    <Typography variant='h6' sx={{fontWeight: 600, mb: 0.5}}>No roles yet</Typography>
                                    <Typography variant='body2' color='text.disabled'>Create your first role to manage venue access.</Typography>
                                </Box>
                            )}

                            {!isLoading && !isError && (roles?.length ?? 0) > 0 && filteredRoles.length === 0 && (
                                <Box sx={{textAlign: 'center', py: 6, color: 'text.secondary'}}>
                                    <Typography variant='body1'>No roles match your search.</Typography>
                                </Box>
                            )}

                            {!isLoading && !isError && filteredRoles.length > 0 && (
                                <Grid container spacing={{xs: 1.5, md: 2}}>
                                    {filteredRoles.map((role) => (
                                        <Grid key={role.id} size={{xs: 12, sm: 6, lg: 4}}>
                                            <RoleCard
                                                role={role}
                                                assignedCount={stats.usersPerRole[role.id] ?? 0}
                                                totalPermissions={permissions.length}
                                                onEdit={handleRoleCardEdit}
                                            />
                                        </Grid>
                                    ))}
                                </Grid>
                            )}
                        </>
                    ) : (
                        <PermissionCatalogTab permissions={permissions} isLoading={permissionsLoading} />
                    )}
                </Container>
            </Box>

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

            {/* Create / Edit role dialog */}
            <RoleFormDialog
                open={crud.isFormOpen}
                role={editTarget}
                permissions={permissions}
                isSubmitting={crud.isSubmitting}
                isDeleting={crud.isDeleting}
                submitError={crud.formError}
                onClose={crud.closeForm}
                onSubmit={crud.handleSubmit}
                onReset={editTarget?.type === 'system' ? () => crud.openResetDialog(editTarget) : undefined}
                onDelete={editTarget?.type === 'custom' ? () => crud.openDeleteDialog(editTarget) : undefined}
            />

            {/* Delete role dialog */}
            <DeleteRoleDialog
                open={Boolean(crud.deleteTarget)}
                roleName={crud.deleteTarget?.name ?? ''}
                mode={crud.deleteMode ?? 'confirm'}
                assignedCount={crud.assignedDeleteCount}
                isSubmitting={crud.isDeleting}
                onClose={crud.closeDeleteDialog}
                onConfirm={crud.handleDeleteConfirm}
            />

            {/* Reset role dialog */}
            <ResetRoleDialog
                open={Boolean(crud.resetTarget)}
                roleName={crud.resetTarget?.name ?? ''}
                isSubmitting={crud.isResetting}
                onClose={crud.closeResetDialog}
                onConfirm={crud.handleResetConfirm}
            />

            {/* Error dialog for mutation failures */}
            <ErrorDialog
                open={Boolean(crud.mutationError)}
                message={crud.mutationError ?? ''}
                onCancel={crud.clearMutationError}
                onBackToPage={crud.clearMutationError}
            />
        </Box>
    );
}

export default PermissionsPage;
