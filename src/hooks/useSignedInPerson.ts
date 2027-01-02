import {useRole} from '@/hooks/roles.hooks';
import {useUser} from '@/hooks/users.hooks';
import {isStaffRole, USER_ROLE_LABELS} from '@/utils/roleUtils';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';

interface SignedInPerson {
    name: string;
    email: string | null;
    /** The name of a custom role, or else the label of the level. */
    role: string | null;
}

/** How the app names whoever is signed in. It reads only what `usePermissionGate` has loaded already. */
export function useSignedInPerson(): SignedInPerson {
    const account = useAppSelector(selectUser);
    const {data: profile} = useUser(account?.uid);
    // Owners have no role document.
    const {data: role} = useRole(isStaffRole(profile?.role) ? profile?.roleId : null);

    const email = profile?.email || account?.email || null;
    const fullName = `${profile?.firstName ?? ''} ${profile?.lastName ?? ''}`.trim();
    const login = email?.split('@')[0] || 'Operator';

    return {
        // The login itself knows no name, only the address.
        name: fullName || login.charAt(0).toUpperCase() + login.slice(1),
        email,
        role: role && !role.kind ? role.name : profile ? USER_ROLE_LABELS[profile.role] : null,
    };
}
