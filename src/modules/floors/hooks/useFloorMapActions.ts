import {usePermissionGate} from '@/hooks/permissions.hooks';
import {PermissionAction} from '@/utils/permission';

export interface FloorMapActions {
    canDuplicate: boolean;
    canDelete: boolean;
    /** False for read-only roles, which get no action menu at all. */
    showActions: boolean;
}

/** What the current role may do with a floor map in the list. */
export function useFloorMapActions(): FloorMapActions {
    const {can} = usePermissionGate();
    // A floor map is copied and deleted together with its tables, so both need both permissions.
    const canDuplicate = can('floors', PermissionAction.CREATE) && can('tables', PermissionAction.CREATE);
    const canDelete = can('floors', PermissionAction.DELETE) && can('tables', PermissionAction.DELETE);

    return {
        canDuplicate,
        canDelete,
        showActions: canDuplicate || canDelete || can('floors', PermissionAction.UPDATE),
    };
}
