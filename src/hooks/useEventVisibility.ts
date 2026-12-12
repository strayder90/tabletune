import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useUser} from '@/hooks/users.hooks';
import type {UserRole} from '@/types/firestore';

export interface EventVisibilityRole {
    role: UserRole | null;
    isResolved: boolean;
}

export function useEventVisibilityRole(): EventVisibilityRole {
    const authUser = useAppSelector(selectUser);
    const profileQuery = useUser(authUser?.uid);
    const role = profileQuery.data?.role ?? null;
    const isResolved = profileQuery.isSuccess || profileQuery.isError;

    return {role, isResolved};
}
