import {useCallback, useMemo, useRef, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {useQueryClient} from '@tanstack/react-query';

import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useUsersByOrganization} from '@/hooks/users.hooks';
import {
    useFloorMapsByVenue,
    useCreateFloorMap,
    useUpdateFloorMap,
    useSetActiveFloorMap,
    useDeleteFloorMap,
} from '@/hooks/floorMaps.hooks';
import {floorMapKeys} from '@/hooks/queryKeys';
import {getFloorMapUsage} from '@/services/floorMaps';
import type {FloorMap, FloorMapUsageEvent} from '@/types/firestore';
import type {
    CreateFloorMapFormValues,
    FloorMapsQueryResult,
    UseFloorMapsReturn,
} from '@modules/floors/types';

export function useFloorMaps(): UseFloorMapsReturn {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const user = useAppSelector(selectUser);

    const {id: venueId, organizationId: activeOrgId} = useActiveVenue();
    // Same org policy as EventsPage: the active venue's organizationId is the
    // single source of truth (rules gate floor maps on organizationId). Falls
    // back to the owner's UID for single-owner orgs (organizationId == owner
    // uid) so the query enables and the loader shows as soon as auth resolves
    // on a hard refresh — no venue-document round-trip first.
    const organizationId = activeOrgId ?? user?.uid ?? '';
    const floorMapsQueryRaw = useFloorMapsByVenue(venueId, organizationId);

    const floorMapsQuery: FloorMapsQueryResult = {
        data: floorMapsQueryRaw.data,
        isLoading: floorMapsQueryRaw.isLoading,
        isError: floorMapsQueryRaw.isError,
        error: floorMapsQueryRaw.error ?? null,
        refetch: floorMapsQueryRaw.refetch,
    };

    // ── User lookup ──
    const {data: usersData} = useUsersByOrganization(organizationId);

    const userLookup = useMemo(() => {
        const lookup: Record<string, string> = {};

        if (usersData) {
            for (const u of usersData) {
                lookup[u.id] = `${u.firstName} ${u.lastName}`;
            }
        }

        return lookup;
    }, [usersData]);

    const createMutation = useCreateFloorMap();
    const renameMutation = useUpdateFloorMap();
    const setActiveMutation = useSetActiveFloorMap();
    const deleteMutation = useDeleteFloorMap();

    // ── Dialog state ──
    const [isCreateOpen, setIsCreateOpen] = useState<boolean>(false);
    const [renameTarget, setRenameTarget] = useState<FloorMap | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<FloorMap | null>(null);
    const [deleteUsage, setDeleteUsage] = useState<FloorMapUsageEvent[] | null>(null);
    const [isEditOpen, setIsEditOpen] = useState<boolean>(false);
    const [editTarget, setEditTarget] = useState<FloorMap | null>(null);

    // Guards the in-flight getFloorMapUsage promise against stale resolution:
    // the ref holds the mapId whose usage fetch may still write to state. If the
    // user closes/reopens the dialog for a different map, an old resolution is
    // discarded instead of leaking into the new dialog.
    const pendingDeleteTargetRef = useRef<string | null>(null);

    // ── Error state ──
    const [createError, setCreateError] = useState<string | null>(null);
    const [renameError, setRenameError] = useState<string | null>(null);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const [setActiveError, setSetActiveError] = useState<string | null>(null);
    const [updateError, setUpdateError] = useState<string | null>(null);

    // ── Success feedback ──
    const [successMessage, setSuccessMessage] = useState<string | null>(null);

    const clearSuccessMessage = useCallback(() => {
        setSuccessMessage(null);
    }, []);

    const clearSetActiveError = useCallback(() => {
        setSetActiveError(null);
    }, []);

    // ── Dialog handlers ──
    const openCreate = useCallback(() => {
        setCreateError(null);
        setIsCreateOpen(true);
    }, []);

    const closeCreate = useCallback(() => {
        setIsCreateOpen(false);
        setCreateError(null);
    }, []);

    const openRename = useCallback((map: FloorMap) => {
        setRenameError(null);
        setRenameTarget(map);
    }, []);

    const closeRename = useCallback(() => {
        setRenameTarget(null);
        setRenameError(null);
    }, []);

    const openEdit = useCallback((map: FloorMap) => {
        setUpdateError(null);
        setIsEditOpen(true);
        setEditTarget(map);
    }, []);

    const closeEdit = useCallback(() => {
        setIsEditOpen(false);
        // Keep editTarget during exit animation — prevents create-form
        // flash (title/button switching to "Create") while MUI Dialog
        // is still visible during its close transition.
        setUpdateError(null);
    }, []);

    const openDelete = useCallback((map: FloorMap) => {
        setDeleteError(null);
        setDeleteUsage(null);
        pendingDeleteTargetRef.current = null;
        setDeleteTarget(map);
    }, []);

    const closeDelete = useCallback(() => {
        setDeleteTarget(null);
        // Keep deleteUsage + deleteError during exit animation — prevents the confirm view
        // ("Delete Floor Map?") from flashing while the dialog closes in error state.
        pendingDeleteTargetRef.current = null;
    }, []);

    // ── Mutation handlers ──
    const handleCreate = useCallback(
        (data: CreateFloorMapFormValues, onSuccess?: () => void) => {
            setCreateError(null);

            createMutation.mutate(
                {
                    venueId: venueId ?? '',
                    organizationId,
                    name: data.name.trim(),
                    activeMap: false,
                    canvasWidth: data.canvasWidth,
                    canvasHeight: data.canvasHeight,
                    gridStep: data.gridStep,
                    backgroundColor: data.backgroundColor || '#333333',
                    createdBy: user?.uid ?? '',
                },
                {
                    onSuccess: () => {
                        setIsCreateOpen(false);
                        setSuccessMessage('Floor map created successfully');
                        onSuccess?.();
                    },
                    onError: (error) => {
                        setCreateError(error.message);
                    },
                }
            );
        },
        [createMutation, venueId, organizationId, user]
    );

    const handleRename = useCallback(
        (mapId: string, newName: string) => {
            setRenameError(null);

            renameMutation.mutate(
                {mapId, data: {name: newName.trim()}},
                {
                    onSuccess: () => {
                        setRenameTarget(null);
                        setSuccessMessage('Floor map renamed successfully');
                    },
                    onError: (error) => {
                        setRenameError(error.message);
                    },
                }
            );
        },
        [renameMutation]
    );

    const handleUpdate = useCallback(
        (mapId: string, data: CreateFloorMapFormValues, onSuccess?: () => void) => {
            setUpdateError(null);
            renameMutation.mutate(
                {
                    mapId,
                    data: {
                        name: data.name.trim(),
                        canvasWidth: data.canvasWidth,
                        canvasHeight: data.canvasHeight,
                        gridStep: data.gridStep,
                        backgroundColor: data.backgroundColor,
                    },
                },
                {
                    onSuccess: () => {
                        setIsEditOpen(false);
                        setEditTarget(null);
                        setSuccessMessage('Floor map updated successfully');
                        onSuccess?.();
                    },
                    onError: (error) => {
                        setUpdateError(error.message);
                    },
                }
            );
        },
        [renameMutation]
    );

    const handleSetActive = useCallback(
        (mapId: string) => {
            setSetActiveError(null);

            // Optimistic update: toggle activeMap for the target map
            const queryKey = floorMapKeys.byVenue(venueId!, organizationId ?? '');
            const previous = queryClient.getQueryData(queryKey);

            queryClient.setQueryData(queryKey, (old: FloorMap[] | undefined) => {
                if (!old) return old;

                return old.map((m) => {
                    if (m.id === mapId) {
                        return {...m, activeMap: !m.activeMap};
                    }

                    return m;
                });
            });

            setActiveMutation.mutate(
                {venueId: venueId ?? '', mapId, organizationId: organizationId ?? ''},
                {
                    onSuccess: () => {
                        setSuccessMessage('Floor map status updated');
                    },
                    onError: (error) => {
                        // Rollback optimistic update
                        if (previous) {
                            queryClient.setQueryData(queryKey, previous);
                        }
                        setSetActiveError(error.message);
                    },
                }
            );
        },
        [setActiveMutation, venueId, organizationId, queryClient]
    );

    const handleDelete = useCallback(
        (mapId: string) => {
            setDeleteError(null);

            deleteMutation.mutate(
                {venueId: venueId ?? '', mapId, organizationId: organizationId ?? ''},
                {
                    onSuccess: () => {
                        setDeleteTarget(null);
                        setSuccessMessage('Floor map deleted successfully');
                    },
                    onError: (error) => {
                        if (error.code === 'floor-map-in-use') {
                            pendingDeleteTargetRef.current = mapId;

                            void getFloorMapUsage(mapId)
                                .then((usage) => {
                                    if (pendingDeleteTargetRef.current === mapId) {
                                        setDeleteUsage(usage);
                                        pendingDeleteTargetRef.current = null;
                                    }
                                })
                                .catch(() => {
                                    // Silent — the generic deleteError is already shown;
                                    // the usage list is best-effort decoration.
                                });
                        }

                        setDeleteError(error.message);
                    },
                }
            );
        },
        [deleteMutation, venueId, organizationId]
    );

    const handleOpenEditor = useCallback(
        (mapId: string) => {
            navigate(`/floor-maps/floors/${mapId}/edit`);
        },
        [navigate]
    );

    const handleRetry = useCallback(() => {
        floorMapsQueryRaw.refetch();
    }, [floorMapsQueryRaw]);

    return {
        floorMapsQuery,
        isCreateOpen,
        renameTarget,
        deleteTarget,
        deleteUsage,
        isCreating: createMutation.isPending,
        isRenaming: renameMutation.isPending,
        isDeleting: deleteMutation.isPending,
        isSettingActive: setActiveMutation.isPending,
        createError,
        renameError,
        deleteError,
        setActiveError,
        openCreate,
        closeCreate,
        openRename,
        closeRename,
        openDelete,
        closeDelete,
        handleCreate,
        handleRename,
        handleDelete,
        handleSetActive,
        handleOpenEditor,
        handleRetry,
        successMessage,
        clearSuccessMessage,
        clearSetActiveError,

        // Edit mode
        userLookup,
        isEditOpen,
        editTarget,
        isUpdating: renameMutation.isPending,
        updateError,
        openEdit,
        closeEdit,
        handleUpdate,
    };
}
