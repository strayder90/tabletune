import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {useLocation, useNavigate, useParams} from 'react-router-dom';
import {
    Box,
    Button,
    Grid,
    Stack,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import Add from '@mui/icons-material/Add';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';

import AppBanner from '@modules/app/components/AppBanner';
import ErrorState from '@modules/app/components/ErrorState';
import {useCloseRouteDialog} from '@modules/app/components/RouteHistoryProvider';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import PageHeader from '@modules/app/components/PageHeader';
import PageScrollArea from '@modules/app/components/PageScrollArea';
import PageShell from '@modules/app/components/PageShell';
import {useRoles} from '@/hooks/roles.hooks';
import {usePermissionGate, usePermissions} from '@/hooks/permissions.hooks';
import {useUsersByOrganization} from '@/hooks/users.hooks';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {useMobileNavHandler} from '@modules/dashboard/hooks/useMobileNavHandler';
import {useRoleSeed} from '@/modules/permissions/hooks/useRoleSeed';
import {usePermissionsCrud} from '@/modules/permissions/hooks/usePermissionsCrud';
import {deriveRoleStats, filterRolesBySearch} from '@/modules/permissions/utils/roleStats';
import {CATALOG_TOTAL_ACTIONS} from '@/modules/permissions/constants/roleCatalog';
import {formButtonSx, formSubmitButtonSx} from '@utils/mui/formButtonSx';
import type {Role} from '@/types/firestore';
import type {PermissionsTab} from '@/modules/permissions/types';
import PermissionsStatCards from '@/modules/permissions/components/PermissionsStatCards';
import PermissionsTabs from '@/modules/permissions/components/PermissionsTabs';
import RolesSearch from '@/modules/permissions/components/RolesSearch';
import RoleCard from '@/modules/permissions/components/RoleCard';
import PermissionComparison from '@/modules/permissions/components/PermissionComparison';
import RoleFormDialog from '@/modules/permissions/components/RoleFormDialog';

function PermissionsPage(): React.JSX.Element {
    const closeRouteDialog = useCloseRouteDialog('/admin/roles', true);
    const navigate = useNavigate();
    const {roleId} = useParams<{roleId?: string}>();
    const isEditMode = Boolean(roleId);
    // Only the owner adds and deletes roles; managers adjust the ones there are. The rules enforce the same.
    const {isBypass: canAddRoles} = usePermissionGate();
    const isAddMode = useLocation().pathname.endsWith('/admin/roles/add');
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const {isDrawerOpen, toggleDrawer} = useDrawer();
    const handleMobileNavChange = useMobileNavHandler();

    const {seedError, orgId} = useRoleSeed();
    const {
        data: roles,
        isLoading: rolesLoading,
        isError: rolesError,
        refetch: refetchRoles,
    } = useRoles(orgId);
    const {
        data: permissions = [],
        isLoading: permissionsLoading,
        isError: permissionsError,
        refetch: refetchPermissions,
    } = usePermissions();
    const {
        data: users = [],
    } = useUsersByOrganization(orgId);

    const [activeTab, setActiveTab] = useState<PermissionsTab>('roles');
    const [rolesSearch, setRolesSearch] = useState('');

    const crud = usePermissionsCrud(roles, orgId);

    const stats = useMemo(
        () => deriveRoleStats(roles ?? [], permissions, users),
        [roles, permissions, users]
    );

    const filteredRoles = useMemo(
        () => filterRolesBySearch(roles ?? [], rolesSearch),
        [roles, rolesSearch]
    );

    // Users-query failures degrade gracefully (assignment counts read 0)
    // instead of blanking the page — only roles/permissions failures gate it.
    const isLoading = rolesLoading || permissionsLoading;
    const isError = rolesError || permissionsError;

    // Edit dialog opens only once the role resolves — never mount the dialog
    // for an unknown/mismatched role id (and never mount+immediately close the
    // dialog, which stalls the modal exit animation in jsdom).
    const editRole = isEditMode ? (roles ?? []).find((r) => r.id === roleId) : undefined;
    const dialogOpen = isAddMode ? canAddRoles : isEditMode && !rolesLoading && Boolean(editRole);

    const handleEditRole = useCallback((role: Role) => navigate(`/admin/roles/${role.id}/edit`), [navigate]);
    const handleCloseDialog = closeRouteDialog;
    const navigateToBase = closeRouteDialog;

    // URL-driven dialog sync: the active route decides whether the role form
    // is open and which role it edits. Close/success paths navigate back to
    // the base route; the sync effect then closes the dialog (edit target
    // survives for the exit animation). An unknown roleId bounces back.
    useEffect(() => {
        if (!dialogOpen) {
            crud.closeForm();

            // Edit route with no resolvable role (unknown id) → bounce to base.
            // So does adding a role without being the owner.
            if (isAddMode || (isEditMode && !rolesLoading)) {
                navigate('/admin/roles', {replace: true});
            }

            return;
        }

        if (isAddMode) {
            if (!crud.isFormOpen || crud.editTarget) crud.openCreateForm();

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

    // ── Loading state: header + divider + spinner, nothing else ──
    if (isLoading) {
        return (
            <PageShell>
                <PageHeader
                    title='Roles & Permissions'
                    helper='Manage user roles and permissions.'
                    onBack={() => navigate('/admin/settings', {replace: true})}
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
                onBack={() => navigate('/admin/settings', {replace: true})}
                onToggleDrawer={toggleDrawer}
                tools={<PermissionsStatCards stats={stats} isLoading={isLoading} />}
            />

            {/* Scrollable content */}
            <PageScrollArea>
                    <Stack direction='row' spacing={1.5} sx={{mt: 2, mb: 1.5, alignItems: 'center', justifyContent: 'space-between'}}>
                        <Box sx={{minWidth: 0}}>
                            <PermissionsTabs value={activeTab} onChange={setActiveTab} />
                        </Box>
                        {canAddRoles && !isError && (
                            <Button
                                variant='contained'
                                startIcon={<Add />}
                                aria-label='Add Role'
                                onClick={() => navigate('/admin/roles/add')}
                                sx={{
                                    ...formButtonSx, ...formSubmitButtonSx, flexShrink: 0, px: 2, whiteSpace: 'nowrap',
                                    // Beside the tabs, the smallest phones only have room for the icon.
                                    [theme.breakpoints.down(380)]: {minWidth: 44, px: 0, fontSize: 0, '& .MuiButton-startIcon': {m: 0}},
                                }}
                            >
                                Add Role
                            </Button>
                        )}
                    </Stack>

                    {seedError && (
                        <AppBanner severity='error' sx={{mb: 2}}>
                            Failed to seed default roles and permissions: {seedError}
                        </AppBanner>
                    )}

                    {isError && (
                        <ErrorState
                            title='Could not load the roles'
                            description='This is usually a temporary connection problem. Please try again.'
                            onRetry={() => {
                                void refetchRoles();
                                void refetchPermissions();
                            }}
                        />
                    )}

                    {!isError && !roles?.length && (
                        <Box sx={{display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: 8, color: 'text.secondary'}}>
                            <ShieldOutlined sx={{fontSize: 48, mb: 2, opacity: 0.5}} />
                            <Typography variant='h6' sx={{fontWeight: 600, mb: 0.5}}>No roles yet</Typography>
                            <Typography variant='body2' color='text.disabled'>Default roles are seeded automatically.</Typography>
                        </Box>
                    )}

                    {!isError && roles && roles.length > 0 && (activeTab === 'permissions' ? (
                        <PermissionComparison roles={roles} usersPerRole={stats.usersPerRole} onEdit={handleEditRole} />
                    ) : (
                        <Stack spacing={2}>
                            <RolesSearch value={rolesSearch} onChange={setRolesSearch} />

                            {filteredRoles.length === 0 ? (
                                <Box sx={{textAlign: 'center', py: 6, color: 'text.secondary'}}>
                                    <Typography variant='body1'>No roles match your search.</Typography>
                                </Box>
                            ) : (
                                <Grid container spacing={{xs: 1.5, md: 2}}>
                                    {filteredRoles.map((role) => (
                                        <Grid key={role.id} size={{xs: 12, md: 6, lg: 4}}>
                                            <RoleCard
                                                role={role}
                                                assignedCount={stats.usersPerRole[role.id] ?? 0}
                                                totalActions={CATALOG_TOTAL_ACTIONS}
                                                onEdit={handleEditRole}
                                            />
                                        </Grid>
                                    ))}
                                </Grid>
                            )}
                        </Stack>
                    ))}
                </PageScrollArea>

            {/* Mobile bottom navigation */}
            {isMobile && (
                <MobileBottomNav
                    value={null}
                    isMenuActive={isDrawerOpen}
                    onChange={handleMobileNavChange}
                />
            )}

            {/* Add / edit role dialog */}
            <RoleFormDialog
                open={dialogOpen}
                role={isAddMode ? null : editRole ?? crud.editTarget}
                assignedCount={stats.usersPerRole[roleId ?? ''] ?? 0}
                isSubmitting={crud.isSubmitting}
                isDeleting={crud.isDeleting}
                submitError={crud.formError}
                onClose={handleCloseDialog}
                onSubmit={(values) => crud.handleSubmit(values, navigateToBase)}
                onDelete={canAddRoles && editRole && !editRole.kind ? () => crud.handleDelete(navigateToBase) : undefined}
            />
        </PageShell>
    );
}

export default PermissionsPage;
