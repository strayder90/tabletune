import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {useLocation, useNavigate, useParams} from 'react-router-dom';
import {
    Alert,
    Box,
    Button,
    Grid,
    Stack,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import {AddRounded, ShieldOutlined} from '@mui/icons-material';

import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import PageHeader from '@modules/app/components/PageHeader';
import PageScrollArea from '@modules/app/components/PageScrollArea';
import PageShell from '@modules/app/components/PageShell';
import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useRoles} from '@/hooks/roles.hooks';
import {usePermissions} from '@/hooks/permissions.hooks';
import {useUsersByOrganization} from '@/hooks/users.hooks';
import ErrorDialog from '@modules/app/components/ErrorDialog';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {useDashboardView} from '@modules/dashboard/hooks/useDashboardView';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {useRoleSeed} from '@/modules/permissions/hooks/useRoleSeed';
import {usePermissionsCrud} from '@/modules/permissions/hooks/usePermissionsCrud';
import {deriveRoleStats, filterRolesBySearch} from '@/modules/permissions/utils/roleStats';
import type {Role} from '@/types/firestore';
import type {PermissionsTab} from '@/modules/permissions/types';
import PermissionsStatCards from '@/modules/permissions/components/PermissionsStatCards';
import PermissionsTabs from '@/modules/permissions/components/PermissionsTabs';
import RolesSearch from '@/modules/permissions/components/RolesSearch';
import RoleCard from '@/modules/permissions/components/RoleCard';
import PermissionCatalogTab from '@/modules/permissions/components/PermissionCatalogTab';
import RoleFormDialog from '@/modules/permissions/components/RoleFormDialog';
import DeleteRoleDialog from '@/modules/permissions/components/DeleteRoleDialog';
import ResetRoleDialog from '@/modules/permissions/components/ResetRoleDialog';

function PermissionsPage(): React.JSX.Element {
    const navigate = useNavigate();
    const {roleId} = useParams<{roleId?: string}>();
    const location = useLocation();
    const isAddMode = location.pathname.endsWith('/add');
    const isEditMode = Boolean(roleId) && !isAddMode;
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const {mobileSection, setMobileSection} = useDashboardView();
    const {isDrawerOpen, toggleDrawer, closeDrawer} = useDrawer();
    const user = useAppSelector(selectUser);

    const {seedError} = useRoleSeed();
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

    // Edit dialog opens only once the role resolves — never flash the create
    // form for an unknown/mismatched role id (and never mount+immediately
    // close the dialog, which stalls the modal exit animation in jsdom).
    const editRole = isEditMode ? (roles ?? []).find((r) => r.id === roleId) : undefined;
    const dialogOpen = isAddMode || (isEditMode && !rolesLoading && Boolean(editRole));

    const handleAddClick = useCallback(() => navigate('/admin/roles/add'), [navigate]);
    const handleEditRole = useCallback((role: Role) => navigate(`/admin/roles/${role.id}/edit`), [navigate]);
    const handleCloseDialog = useCallback(() => navigate('/admin/roles', {replace: true}), [navigate]);
    const navigateToBase = useCallback(() => navigate('/admin/roles', {replace: true}), [navigate]);

    // URL-driven dialog sync: the active route decides whether the role form is
    // open and which mode it runs in. Close/success paths navigate back to the
    // base route; the sync effect then closes the dialog (edit target survives
    // for the exit animation). An unknown roleId bounces back to the base.
    useEffect(() => {
        if (!dialogOpen) {
            crud.closeForm();

            // Edit route with no resolvable role (unknown id) → bounce to base.
            if (isEditMode && !rolesLoading) {
                navigate('/admin/roles', {replace: true});
            }

            return;
        }

        if (isAddMode) {
            crud.openCreateForm();

            return;
        }

        // Guarded by `dialogOpen`: roles are loaded and the role resolved.
        if (!editRole) {
            return;
        }

        if (!crud.isFormOpen || crud.editTarget?.id !== editRole.id) {
            crud.openEditForm(editRole);
        }
    }, [dialogOpen, isAddMode, isEditMode, rolesLoading, editRole, navigate, crud]);

    const {editTarget} = crud;

    // ── Loading state: header + divider + spinner, nothing else ──
    if (isLoading) {
        return (
            <PageShell>
                <PageHeader
                    title='Roles & Permissions'
                    helper='Manage user roles and permissions.'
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
                title='Roles & Permissions'
                helper='Manage user roles and permissions.'
                onBack={() => navigate(-1)}
                onToggleDrawer={toggleDrawer}
                tools={<PermissionsStatCards stats={stats} isLoading={isLoading} />}
            />

            {/* Scrollable content */}
            <PageScrollArea>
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
                                direction='row'
                                sx={{flexWrap: 'wrap', alignItems: 'center', gap: 1.5, mb: 2}}
                            >
                                <RolesSearch value={rolesSearch} onChange={setRolesSearch} />
                                <Button
                                    variant='contained'
                                    size='medium'
                                    startIcon={<AddRounded sx={{fontSize: '20px'}} />}
                                    onClick={handleAddClick}
                                    sx={{
                                        whiteSpace: 'nowrap',
                                        fontWeight: 600,
                                        borderRadius: 1.5,
                                        px: 2.5,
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
                                    Add Role
                                </Button>
                            </Stack>

                            {isError && (
                                <Box sx={{textAlign: 'center', py: 6, color: 'text.secondary'}}>
                                    <Typography variant='body1'>Failed to load roles and permissions. Please try again later.</Typography>
                                </Box>
                            )}

                            {!isError && (roles?.length ?? 0) === 0 && (
                                <Box sx={{display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: 8, color: 'text.secondary'}}>
                                    <ShieldOutlined sx={{fontSize: 48, mb: 2, opacity: 0.5}} />
                                    <Typography variant='h6' sx={{fontWeight: 600, mb: 0.5}}>No roles yet</Typography>
                                    <Typography variant='body2' color='text.disabled'>Create your first role to manage venue access.</Typography>
                                </Box>
                            )}

                            {!isError && (roles?.length ?? 0) > 0 && filteredRoles.length === 0 && (
                                <Box sx={{textAlign: 'center', py: 6, color: 'text.secondary'}}>
                                    <Typography variant='body1'>No roles match your search.</Typography>
                                </Box>
                            )}

                            {!isError && filteredRoles.length > 0 && (
                                <Grid container spacing={{xs: 1.5, md: 2}}>
                                    {filteredRoles.map((role) => (
                                        <Grid key={role.id} size={{xs: 12, sm: 6, lg: 4}}>
                                            <RoleCard
                                                role={role}
                                                assignedCount={stats.usersPerRole[role.id] ?? 0}
                                                totalPermissions={permissions.length}
                                                onEdit={handleEditRole}
                                            />
                                        </Grid>
                                    ))}
                                </Grid>
                            )}
                        </>
                    ) : (
                        <PermissionCatalogTab permissions={permissions} isLoading={permissionsLoading} />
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

            {/* Create / Edit role dialog */}
            <RoleFormDialog
                open={dialogOpen}
                role={editRole ?? crud.editTarget}
                permissions={permissions}
                isSubmitting={crud.isSubmitting}
                isDeleting={crud.isDeleting}
                submitError={crud.formError}
                onClose={handleCloseDialog}
                onSubmit={(values) => crud.handleSubmit(values, navigateToBase)}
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
                onConfirm={() => crud.handleDeleteConfirm(navigateToBase)}
            />

            {/* Reset role dialog */}
            <ResetRoleDialog
                open={Boolean(crud.resetTarget)}
                roleName={crud.resetTarget?.name ?? ''}
                isSubmitting={crud.isResetting}
                onClose={crud.closeResetDialog}
                onConfirm={() => crud.handleResetConfirm(navigateToBase)}
            />

            {/* Error dialog for mutation failures */}
            <ErrorDialog
                open={Boolean(crud.mutationError)}
                message={crud.mutationError ?? ''}
                onCancel={crud.clearMutationError}
                onBackToPage={crud.clearMutationError}
            />
        </PageShell>
    );
}

export default PermissionsPage;
