import type {FloorMap, FloorMapUsageEvent} from '@/types/firestore';

// ── Form Values ──
export interface CreateFloorMapFormValues {
    secondLevel?: FloorMap['secondLevel'];
    name: string;
    canvasWidth: number;
    canvasHeight: number;
    gridStep: number;
    backgroundColor: string;
}

// ── Query Result ──
export interface FloorMapsQueryResult {
    data: FloorMap[] | undefined;
    isLoading: boolean;
    isError: boolean;
    error: Error | null;
    refetch: () => void;
}

// ── Component Props ──
export interface FloorMapsTableProps {
    floorMaps: FloorMap[];
    isLoading: boolean;
    isError: boolean;
    error: Error | null;
    onRefetch: () => void;
    onCreateNew: () => void;
    onRename: (map: FloorMap) => void;
    onSetActive: (mapId: string) => void;
    onDuplicate: (map: FloorMap) => void;
    onDelete: (map: FloorMap) => void;
    userLookup: Record<string, string>;
}

export interface MobileFloorMapCardProps {
    floorMap: FloorMap;
    onRename: (map: FloorMap) => void;
    onSetActive: (mapId: string) => void;
    onDuplicate: (map: FloorMap) => void;
    onDelete: (map: FloorMap) => void;
}

export interface CreateFloorMapDialogProps {
    defaultFloorCount?: 1 | 2;
    open: boolean;
    onClose: () => void;
    onSubmit: (data: CreateFloorMapFormValues) => void;
    isSubmitting: boolean;
    submitError: string | null;
    floorMap?: FloorMap | null;
}

export interface RenameFloorMapDialogProps {
    open: boolean;
    currentName: string;
    onClose: () => void;
    onSubmit: (newName: string) => void;
    isSubmitting: boolean;
    submitError: string | null;
}

export interface DeleteFloorMapDialogProps {
    open: boolean;
    floorMap: FloorMap | null;
    isSubmitting: boolean;
    submitError: string | null;
    onClose: () => void;
    onConfirm: (mapId: string) => void;
    /** Events currently referencing the map — rendered in the error branch when deletion is blocked. */
    usageEvents?: FloorMapUsageEvent[];
}

export interface UseFloorMapsReturn {
    defaultFloorCount?: 1 | 2;
    floorMapsQuery: FloorMapsQueryResult;
    /**
     * The ACTIVE venue list read FAILED. Distinct from an empty floor map list:
     * on this path the page renders the retryable error state instead of the
     * empty state (whose "Add Floor" CTA invites a write into a tenant we could
     * not read).
     */
    venuesError: boolean;
    isCreateOpen: boolean;
    renameTarget: FloorMap | null;
    deleteTarget: FloorMap | null;
    /** Usage events for the blocked delete — populated after a `floor-map-in-use` error. */
    deleteUsage: FloorMapUsageEvent[] | null;
    isCreating: boolean;
    isRenaming: boolean;
    isDeleting: boolean;
    isSettingActive: boolean;
    createError: string | null;
    renameError: string | null;
    deleteError: string | null;
    setActiveError: string | null;
    openCreate: () => void;
    closeCreate: () => void;
    openRename: (map: FloorMap) => void;
    closeRename: () => void;
    openDelete: (map: FloorMap) => void;
    closeDelete: () => void;
    handleCreate: (data: CreateFloorMapFormValues, onSuccess?: () => void) => void;
    handleRename: (mapId: string, newName: string) => void;
    handleDelete: (mapId: string) => void;
    handleSetActive: (mapId: string) => void;
    /** Creates an inactive copy with all tables and no reservations. */
    handleDuplicate: (map: FloorMap) => void;
    isDuplicating: boolean;
    handleOpenEditor: (mapId: string) => void;
    handleRetry: () => void;
    successMessage: string | null;
    clearSuccessMessage: () => void;
    clearSetActiveError: () => void;

    // Edit mode
    userLookup: Record<string, string>;
    isEditOpen: boolean;
    editTarget: FloorMap | null;
    isUpdating: boolean;
    updateError: string | null;
    openEdit: (map: FloorMap) => void;
    closeEdit: () => void;
    handleUpdate: (mapId: string, data: CreateFloorMapFormValues, onSuccess?: () => void) => void;
}
