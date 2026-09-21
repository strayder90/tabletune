import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {useNavigate, useParams} from 'react-router-dom';
import {
    Alert,
    Box,
    Grid,
    Stack,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import {ShieldOutlined} from '@mui/icons-material';

import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import PageHeader from '@modules/app/components/PageHeader';
import PageScrollArea from '@modules/app/components/PageScrollArea';
import PageShell from '@modules/app/components/PageShell';
import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useRoles} from '@/hooks/roles.hooks';
import {usePermissions} from '@/hooks/permissions.hooks';
import {useUsersByOrganization} from '@/hooks/users.hooks';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {useDashboardView} from '@modules/dashboard/hooks/useDashboardView';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {useRoleSeed} from '@/modules/permissions/hooks/useRoleSeed';
import {usePermissionsCrud} from '@/modules/permissions/hooks/usePermissionsCrud';
import {deriveRoleStats, filterRolesBySearch} from '@/modules/permissions/utils/roleStats';
import {CATALOG_TOTAL_ACTIONS} from '@/modules/permissions/constants/roleCatalog';
import type {Role} from '@/types/firestore';
import type {PermissionsTab} from '@/modules/permissions/types';
import PermissionsStatCards from '@/modules/permissions/components/PermissionsStatCards';
import PermissionsTabs from '@/modules/permissions/components/PermissionsTabs';
import RolesSearch from '@/modules/permissions/components/RolesSearch';
import RoleCard from '@/modules/permissions/components/RoleCard';
import PermissionCatalogTab from '@/modules/permissions/components/PermissionCatalogTab';
import RoleFormDialog from '@/modules/permissions/components/RoleFormDialog';

function PermissionsPage(): React.JSX.Element {
    const navigate = useNavigate();
    const {roleId} = useParams<{roleId?: string}>();
    const isEditMode = Boolean(roleId);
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
    } = useUsersByOrganization(user?.uid);

    const [activeTab, setActiveTab] = useState<PermissionsTab>('roles');
    const [rolesSearch, setRolesSearch] = useState('');

    const crud = usePermissionsCrud(roles);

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
    const dialogOpen = isEditMode && !rolesLoading && Boolean(editRole);

    const handleEditRole = useCallback((role: Role) => navigate(`/admin/roles/${role.id}/edit`), [navigate]);
    const handleCloseDialog = useCallback(() => navigate('/admin/roles', {replace: true}), [navigate]);
    const navigateToBase = useCallback(() => navigate('/admin/roles', {replace: true}), [navigate]);

    // URL-driven dialog sync: the active route decides whether the role form
    // is open and which role it edits. Close/success paths navigate back to
    // the base route; the sync effect then closes the dialog (edit target
    // survives for the exit animation). An unknown roleId bounces back.
    useEffect(() => {
        if (!dialogOpen) {
            crud.closeForm();

            // Edit route with no resolvable role (unknown id) → bounce to base.
            if (isEditMode && !rolesLoading) {
                navigate('/admin/roles', {replace: true});
            }

            return;
        }

        // Guarded by `dialogOpen`: roles are loaded and the role resolved.
        if (!editRole) {
            return;
        }

        if (!crud.isFormOpen || crud.editTarget?.id !== editRole.id) {
            crud.openEditForm(editRole);
        }
    }, [dialogOpen, isEditMode, rolesLoading, editRole, navigate, crud]);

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
                            {/* Toolbar — search only (the three roles are fixed) */}
                            <Stack
                                direction='row'
                                sx={{flexWrap: 'wrap', alignItems: 'center', gap: 1.5, mb: 2}}
                            >
                                <RolesSearch value={rolesSearch} onChange={setRolesSearch} />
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
                                    <Typography variant='body2' color='text.disabled'>Default roles are seeded automatically.</Typography>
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
                                                totalActions={CATALOG_TOTAL_ACTIONS}
                                                onEdit={handleEditRole}
                                            />
                                        </Grid>
                                    ))}
                                </Grid>
                            )}
                        </>
                    ) : (
                        <PermissionCatalogTab isLoading={permissionsLoading} />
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

            {/* Edit role dialog */}
            <RoleFormDialog
                open={dialogOpen}
                role={editRole ?? crud.editTarget}
                isSubmitting={crud.isSubmitting}
                submitError={crud.formError}
                onClose={handleCloseDialog}
                onSubmit={(values) => crud.handleSubmit(values, navigateToBase)}
            />
        </PageShell>
    );
}

export default PermissionsPage;
