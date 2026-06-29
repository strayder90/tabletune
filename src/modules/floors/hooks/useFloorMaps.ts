import {useCallback, useMemo, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {useQueryClient} from '@tanstack/react-query';

import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useVenue} from '@/hooks/venues.hooks';
import {useUsersByOrganization} from '@/hooks/users.hooks';
import {
    useFloorMapsByVenue,
    useCreateFloorMap,
    useUpdateFloorMap,
    useSetActiveFloorMap,
    useDeleteFloorMap,
} from '@/hooks/floorMaps.hooks';
import {floorMapKeys} from '@/hooks/queryKeys';
import type {FloorMap} from '@/types/firestore';
import type {
    CreateFloorMapFormValues,
    FloorMapsQueryResult,
    UseFloorMapsReturn,
} from '@modules/floors/types';

export function useFloorMaps(): UseFloorMapsReturn {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const user = useAppSelector(selectUser);

    const {id: venueId} = useActiveVenue();
    const venueQuery = useVenue(venueId);
    const floorMapsQueryRaw = useFloorMapsByVenue(venueId);

    const floorMapsQuery: FloorMapsQueryResult = {
        data: floorMapsQueryRaw.data,
        isLoading: floorMapsQueryRaw.isLoading,
        isError: floorMapsQueryRaw.isError,
        error: floorMapsQueryRaw.error ?? null,
        refetch: floorMapsQueryRaw.refetch,
    };

    // ── User lookup ──
    const organizationId = venueQuery.data?.organizationId;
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
    const [editTarget, setEditTarget] = useState<FloorMap | null>(null);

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
        setEditTarget(map);
    }, []);

    const closeEdit = useCallback(() => {
        setEditTarget(null);
        setUpdateError(null);
    }, []);

    const openDelete = useCallback((map: FloorMap) => {
        setDeleteError(null);
        setDeleteTarget(map);
    }, []);

    const closeDelete = useCallback(() => {
        setDeleteTarget(null);
        setDeleteError(null);
    }, []);

    // ── Mutation handlers ──
    const handleCreate = useCallback(
        (data: CreateFloorMapFormValues) => {
            setCreateError(null);

            createMutation.mutate(
                {
                    venueId: venueId ?? '',
                    organizationId: venueQuery.data?.organizationId ?? '',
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
                    },
                    onError: (error) => {
                        setCreateError(error.message);
                    },
                }
            );
        },
        [createMutation, venueId, venueQuery, user]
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
        (mapId: string, data: CreateFloorMapFormValues) => {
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
                        setEditTarget(null);
                        setSuccessMessage('Floor map updated successfully');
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

            // Optimistic update: immediately set activeMap in cache
            const queryKey = floorMapKeys.byVenue(venueId!);
            const previous = queryClient.getQueryData(queryKey);

            queryClient.setQueryData(queryKey, (old: FloorMap[] | undefined) => {
                if (!old) return old;

                return old.map((m) => ({
                    ...m,
                    activeMap: m.id === mapId,
                }));
            });

            setActiveMutation.mutate(
                {venueId: venueId ?? '', mapId},
                {
                    onSuccess: () => {
                        setSuccessMessage('Floor map set as active');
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
        [setActiveMutation, venueId, queryClient]
    );

    const handleDelete = useCallback(
        (mapId: string) => {
            if (deleteTarget?.activeMap) {
                setDeleteError('Cannot delete the active floor map. Set a different map as active first.');

                return;
            }

            setDeleteError(null);

            deleteMutation.mutate(
                {venueId: venueId ?? '', mapId},
                {
                    onSuccess: () => {
                        setDeleteTarget(null);
                        setSuccessMessage('Floor map deleted successfully');
                    },
                    onError: (error) => {
                        setDeleteError(error.message);
                    },
                }
            );
        },
        [deleteMutation, deleteTarget, venueId]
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
        isEditOpen: Boolean(editTarget),
        editTarget,
        isUpdating: renameMutation.isPending,
        updateError,
        openEdit,
        closeEdit,
        handleUpdate,
    };
}
