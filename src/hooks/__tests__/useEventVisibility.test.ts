import {renderHook} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {useEventVisibility} from '@/hooks/useEventVisibility';
import {createDenyAllGate, createPermissionGate} from '@/testing/permissionGate';
import {PermissionAction} from '@/utils/permission';

const mocks = vi.hoisted(() => ({useUser: vi.fn(), usePermissionGate: vi.fn()}));

vi.mock('@redux/hooks', () => ({useAppSelector: () => ({uid: 'user-1'})}));
vi.mock('@/hooks/users.hooks', () => ({useUser: mocks.useUser}));
vi.mock('@/hooks/permissions.hooks', () => ({usePermissionGate: mocks.usePermissionGate}));

const signInAs = (role: string, eventActions: readonly number[] = []) => {
    mocks.useUser.mockReturnValue({data: {role}, isSuccess: true, isError: false});
    mocks.usePermissionGate.mockReturnValue(createPermissionGate({
        can: (resource, action) => resource === 'events' && eventActions.includes(action),
    }));
};

const visibility = () => renderHook(() => useEventVisibility()).result.current;

describe('useEventVisibility', () => {
    beforeEach(() => vi.resetAllMocks());

    test.each(['staff', 'hostess'])('hides drafts from %s who can only view events', (role) => {
        signInAs(role, [PermissionAction.READ]);

        expect(visibility()).toEqual({hidesDrafts: true, isResolved: true});
    });

    test.each([PermissionAction.CREATE, PermissionAction.UPDATE])('shows drafts to a role with event action %s', (action) => {
        signInAs('staff', [PermissionAction.READ, action]);

        expect(visibility().hidesDrafts).toBe(false);
    });

    test('managers always see drafts', () => {
        signInAs('manager');

        expect(visibility()).toEqual({hidesDrafts: false, isResolved: true});
    });

    test('hides drafts and stays unresolved while the permissions load', () => {
        signInAs('staff');
        mocks.usePermissionGate.mockReturnValue(createDenyAllGate({isReady: false}));

        expect(visibility()).toEqual({hidesDrafts: true, isResolved: false});
    });
});
