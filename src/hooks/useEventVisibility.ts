import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {useUser} from '@/hooks/users.hooks';
import {PermissionAction} from '@/utils/permission';

export interface EventVisibility {
    /** True for hostess and staff, custom roles included, unless their role may create or edit events. */
    hidesDrafts: boolean;
    isResolved: boolean;
}

export function useEventVisibility(): EventVisibility {
    const authUser = useAppSelector(selectUser);
    const profileQuery = useUser(authUser?.uid);
    const {can, isReady} = usePermissionGate();
    const role = profileQuery.data?.role;
    const dependsOnPermissions = role === 'staff' || role === 'hostess';

    return {
        hidesDrafts: dependsOnPermissions
            && !can('events', PermissionAction.CREATE)
            && !can('events', PermissionAction.UPDATE),
        isResolved: (profileQuery.isSuccess || profileQuery.isError) && (!dependsOnPermissions || isReady),
    };
}
