/* eslint-disable no-unused-vars */
/**
 * Type definitions for the VenueSettings module.
 *
 * All callback parameter names in function type expressions use
 * the _ prefix convention. The eslint-disable above is necessary
 * because the base no-unused-vars rule does not recognize that
 * callback parameter names in type definitions are structural
 * type metadata, not actual variable declarations.
 */
import type {FloorMap} from '@/types/firestore';

// ── Form Values ──

export interface CreateFloorMapFormValues {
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
    onOpenEditor: (mapId: string) => void;
    onRename: (map: FloorMap) => void;
    onSetActive: (mapId: string) => void;
    onDelete: (map: FloorMap) => void;
}

export interface MobileFloorMapCardProps {
    floorMap: FloorMap;
    onOpenEditor: (mapId: string) => void;
    onRename: (map: FloorMap) => void;
    onSetActive: (mapId: string) => void;
    onDelete: (map: FloorMap) => void;
}

export interface CreateFloorMapDialogProps {
    open: boolean;
    onClose: () => void;
    onSubmit: (data: CreateFloorMapFormValues) => void;
    isSubmitting: boolean;
    submitError: string | null;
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
}

// ── Hook Return ──

export interface UseVenueSettingsReturn {
    floorMapsQuery: FloorMapsQueryResult;
    isCreateOpen: boolean;
    renameTarget: FloorMap | null;
    deleteTarget: FloorMap | null;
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
    handleCreate: (data: CreateFloorMapFormValues) => void;
    handleRename: (mapId: string, newName: string) => void;
    handleDelete: (mapId: string) => void;
    handleSetActive: (mapId: string) => void;
    handleOpenEditor: (mapId: string) => void;
    handleRetry: () => void;
    /** Latest successful action name for snackbar feedback */
    successMessage: string | null;
    clearSuccessMessage: () => void;
    clearSetActiveError: () => void;
}
