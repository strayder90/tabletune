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
    useDuplicateFloorMap,
    useUpdateFloorMap,
    useSetActiveFloorMap,
    useDeleteFloorMap,
} from '@/hooks/floorMaps.hooks';
import {floorMapKeys, tableKeys} from '@/hooks/queryKeys';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {PermissionAction} from '@/utils/permission';
import {importFloorPlan} from '@/services/floorPlanPersistence';
import type {FloorPlanFile} from '@modules/floorEditor/utils/floorPlanFile';
import {copyName} from '@modules/floors/utils/floorMapUtils';
import {getFloorMapUsage} from '@/services/floorMaps';
import type {FloorMap, FloorMapUsageEvent} from '@/types/firestore';
import type {
    CreateFloorMapFormValues,
    FloorMapsQueryResult,
    UseFloorMapsReturn,
} from '@modules/floors/types';
import {toShownError} from '@utils/errors/appError';
import type {ShownError} from '@utils/errors/types';

export function useFloorMaps(): UseFloorMapsReturn {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const user = useAppSelector(selectUser);
    const {can, isReady} = usePermissionGate();

    const {id: venueId, organizationId, defaultFloorCount, venuesError, venuesFailure, venuesResolved, refetchVenues} = useActiveVenue();

    // ORG SCOPE (ISSUE-1 fix — never substitute the signed-in user's uid).
    //
    // The rules gate the floor map read on `resource.data.organizationId`, and
    // the organization is the ACTIVE VENUE's owner uid. For an org-assigned team
    // member (manager / hostess / staff) that owner uid is NOT `user.uid`, so
    // falling back to the operator's own uid issued a cross-tenant org-scoped
    // query on a cold load (hard refresh), before `useActiveVenue()` had
    // resolved — and Firestore DENIED it. Client-side navigation only appeared
    // to work because the query was already cached.
    //
    // `organizationId` is therefore `undefined` until the venue resolves; the
    // underlying query is `enabled: !!venueId && !!organizationId`, so it waits.
    //
    // "No org yet" is NOT the same as "still resolving", and `venuesError` is not
    // the settled sentinel: a staff member whose `venueIds` is empty leaves
    // `useVenuesByIds` DISABLED, and a disabled v5 query reports BOTH
    // `isLoading === false` and `isError === false` — so `venuesError` stayed
    // false and this page spun on `<LoadingSpinner/>` forever, with no error, no
    // retry and no escape. `venuesResolved` is the settled-successfully flag that
    // separates that (legitimate, empty) answer from the unresolved window, and
    // `venuesError` still short-circuits a FAILED read — which is settled too and
    // must reach `venuesError` below as a retryable state, not a loader.
    const isOrgPending = !organizationId && !venuesResolved && !venuesError;
    const floorMapsQueryRaw = useFloorMapsByVenue(venueId, organizationId);

    const floorMapsQuery: FloorMapsQueryResult = {
        data: floorMapsQueryRaw.data,
        // TanStack Query v5 reports `isLoading === false` for a DISABLED query
        // (`isLoading = isPending && isFetching`), so the org-resolution window
        // would otherwise render as the EMPTY state (or a stale error). Folding
        // the pending condition into `isLoading` keeps `FloorMapsPage`'s single
        // loader gate authoritative — and, as a bonus, stops its `/edit`
        // not-found guard from redirecting while the org is still resolving.
        isLoading: isOrgPending || floorMapsQueryRaw.isLoading,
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
    const duplicateMutation = useDuplicateFloorMap();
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
    const [createError, setCreateError] = useState<ShownError | null>(null);
    const [renameError, setRenameError] = useState<ShownError | null>(null);
    const [deleteError, setDeleteError] = useState<ShownError | null>(null);
    const [setActiveError, setSetActiveError] = useState<ShownError | null>(null);
    const [updateError, setUpdateError] = useState<ShownError | null>(null);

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

            // Fail closed (same rule as StaffPage / useEventsCrud): the org is
            // the only valid write scope and it is unresolved until the active
            // venue resolves. Writing `organizationId: ''` would be a write
            // against an empty scope that the rules refuse anyway.
            if (!organizationId) {
                setCreateError('Add a venue first. A floor belongs to a venue.');

                return;
            }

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
                    ...(data.secondLevel ? {secondLevel: data.secondLevel} : {}),
                    createdBy: user?.uid ?? '',
                },
                {
                    onSuccess: () => {
                        setIsCreateOpen(false);
                        setSuccessMessage('Floor map created successfully');
                        onSuccess?.();
                    },
                    onError: (error) => {
                        setCreateError(toShownError(error, 'create-floor'));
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
                        setRenameError(toShownError(error, 'save-floor'));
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
                        ...(data.secondLevel ? {secondLevel: data.secondLevel} : {}),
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
                        setUpdateError(toShownError(error, 'save-floor'));
                    },
                }
            );
        },
        [renameMutation]
    );

    const handleSetActive = useCallback(
        (mapId: string) => {
            setSetActiveError(null);

            // Optimistic update: toggle the target map; a new main floor replaces the old one
            const queryKey = floorMapKeys.byVenue(venueId!, organizationId ?? '');
            const previous = queryClient.getQueryData<FloorMap[]>(queryKey);
            // The opposite of what the button showed, whatever a colleague has done since.
            const isActive = !previous?.find((m) => m.id === mapId)?.activeMap;

            queryClient.setQueryData(queryKey, (old: FloorMap[] | undefined) =>
                old?.map((m) => m.id === mapId ? {...m, activeMap: isActive} : isActive ? {...m, activeMap: false} : m));

            setActiveMutation.mutate(
                {venueId: venueId ?? '', mapId, organizationId: organizationId ?? '', isActive},
                {
                    onSuccess: () => {
                        setSuccessMessage('Floor map status updated');
                    },
                    onError: (error) => {
                        // Rollback optimistic update
                        if (previous) {
                            queryClient.setQueryData(queryKey, previous);
                        }
                        // Somebody else may have changed a floor in the meantime.
                        void queryClient.invalidateQueries({queryKey});
                        setSetActiveError(toShownError(error, 'activate-floor'));
                    },
                }
            );
        },
        [setActiveMutation, venueId, organizationId, queryClient]
    );

    const handleDuplicate = useCallback(
        (map: FloorMap) => {
            // A second tap while the first copy is being written would create two.
            if (duplicateMutation.isPending) return;
            setSetActiveError(null);
            const name = copyName(map.name, (floorMapsQueryRaw.data ?? []).map((item) => item.name));

            duplicateMutation.mutate({mapId: map.id, name, createdBy: user?.uid}, {
                onSuccess: () => {
                    setSuccessMessage(`Created ${name}. The copy is inactive.`);
                },
                onError: (error) => {
                    setSetActiveError(toShownError(error, 'create-floor'));
                },
            });
        },
        [duplicateMutation, floorMapsQueryRaw.data, user?.uid]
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

                        setDeleteError(toShownError(error, 'delete-floor'));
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

    // Retries whichever read failed: a denied/timed-out VENUE read (the floor map
    // query is disabled in that state, so retrying it would be a no-op that left
    // the user stuck) or the floor map read itself.
    const handleRetry = useCallback(() => {
        if (venuesError) {
            refetchVenues();

            return;
        }

        floorMapsQueryRaw.refetch();
    }, [venuesError, refetchVenues, floorMapsQueryRaw]);

    return {
        floorImport: venueId && organizationId && user?.uid && isReady && can('floors', PermissionAction.CREATE) && can('tables', PermissionAction.CREATE) ? {
            venueId,
            async create(plan: FloorPlanFile, name: string) {
                await importFloorPlan({...plan.floor, name, venueId, organizationId, activeMap: false, createdBy: user.uid}, plan.tables);
                void queryClient.invalidateQueries({queryKey: floorMapKeys.all});
                void queryClient.invalidateQueries({queryKey: tableKeys.all});
                setSuccessMessage('Floor map imported as an inactive copy.');
            },
        } : undefined,
        floorMapsQuery,
        defaultFloorCount,
        venuesError,
        venuesFailure,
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
        handleDuplicate,
        isDuplicating: duplicateMutation.isPending,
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
