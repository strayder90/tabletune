import {usePermissionGate} from '@/hooks/permissions.hooks';
import {PermissionAction} from '@/utils/permission';
import type {PermissionActionValue} from '@/utils/permission';

/**
 * What the user may do with reservations on a page that both the Reservations
 * page and the Scheduler lead to. Either permission is enough, as in
 * `firestore.rules`.
 */
export function useReservationAccess() {
    const {can} = usePermissionGate();
    const either = (action: PermissionActionValue) => can('reservations', action) || can('schedule', action);

    return {
        canCreate: either(PermissionAction.CREATE),
        canUpdate: either(PermissionAction.UPDATE),
        canDelete: either(PermissionAction.DELETE),
        /** Giving a reservation a table; in the Scheduler that comes with creating. */
        canAssign: either(PermissionAction.UPDATE) || can('schedule', PermissionAction.CREATE),
    };
}
