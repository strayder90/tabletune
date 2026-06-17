import {useCallback, useState} from 'react';
import {useNavigate} from 'react-router-dom';

import {useVenue} from '@/hooks/venues.hooks';
import {
    useFloorMapsByVenue,
    useCreateFloorMap,
    useUpdateFloorMap,
    useSetActiveFloorMap,
    useDeleteFloorMap,
} from '@/hooks/floorMaps.hooks';
import type {FloorMap} from '@/types/firestore';
import type {CreateFloorMapFormValues, FloorMapsQueryResult, UseVenueSettingsReturn} from '@modules/venueSettings/types';
import {getVenueId} from '@/config/venue';

export function useVenueSettings(): UseVenueSettingsReturn {
    const navigate = useNavigate();

    // ── Queries ──
    const venueId = getVenueId();
    const venueQuery = useVenue(venueId);
    const floorMapsQueryRaw = useFloorMapsByVenue(venueId);

    const floorMapsQuery: FloorMapsQueryResult = {
        data: floorMapsQueryRaw.data,
        isLoading: floorMapsQueryRaw.isLoading,
        isError: floorMapsQueryRaw.isError,
        error: floorMapsQueryRaw.error ?? null,
        refetch: floorMapsQueryRaw.refetch,
    };

    // ── Mutations ──
    const createMutation = useCreateFloorMap();
    const renameMutation = useUpdateFloorMap();
    const setActiveMutation = useSetActiveFloorMap();
    const deleteMutation = useDeleteFloorMap();

    // ── Dialog state ──
    const [isCreateOpen, setIsCreateOpen] = useState<boolean>(false);
    const [renameTarget, setRenameTarget] = useState<FloorMap | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<FloorMap | null>(null);

    // ── Error state ──
    const [createError, setCreateError] = useState<string | null>(null);
    const [renameError, setRenameError] = useState<string | null>(null);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const [setActiveError, setSetActiveError] = useState<string | null>(null);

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
                    venueId: venueId,
                    organizationId: venueQuery.data?.organizationId ?? '',
                    name: data.name.trim(),
                    activeMap: false,
                    canvasWidth: data.canvasWidth,
                    canvasHeight: data.canvasHeight,
                    gridStep: data.gridStep,
                    backgroundColor: data.backgroundColor || '#333333',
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
        [createMutation, venueId, venueQuery]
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

    const handleSetActive = useCallback(
        (mapId: string) => {
            setSetActiveError(null);

            setActiveMutation.mutate(
                {venueId: getVenueId(), mapId},
                {
                    onSuccess: () => {
                        setSuccessMessage('Floor map set as active');
                    },
                    onError: (error) => {
                        setSetActiveError(error.message);
                    },
                }
            );
        },
        [setActiveMutation]
    );

    const handleDelete = useCallback(
        (mapId: string) => {
            // Guard: prevent deleting the active floor map
            if (deleteTarget?.activeMap) {
                setDeleteError('Cannot delete the active floor map. Set a different map as active first.');

                return;
            }

            setDeleteError(null);

            deleteMutation.mutate(
                {venueId: getVenueId(), mapId},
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
        [deleteMutation, deleteTarget]
    );

    // ── Navigation ──
    const handleOpenEditor = useCallback(
        (mapId: string) => {
            navigate(`/admin/venue/floors/${mapId}/edit`);
        },
        [navigate]
    );

    // ── Retry ──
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
    };
}
