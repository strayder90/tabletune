import {renderHook} from '@testing-library/react';
import {beforeEach, expect, test, vi} from 'vitest';

import {usePlanUsage} from '@modules/settings/hooks/usePlanUsage';

const known = vi.hoisted(() => ({users: undefined as unknown[] | undefined, venues: [] as {id: string}[], venuesResolved: false}));

vi.mock('@/hooks/users.hooks', () => ({useUsersByOrganization: () => ({data: known.users})}));
vi.mock('@/hooks/useActiveVenue', () => ({useActiveVenue: () => known}));
// Counts one floor map for every venue it is asked about, and knows nothing without venues.
vi.mock('@/hooks/floorMaps.hooks', () => ({useFloorMapCount: (venues?: unknown[]) => venues?.length}));

beforeEach(() => { Object.assign(known, {users: undefined, venues: [], venuesResolved: false}); });

test('what an organization uses is unknown until it has loaded, and never looks like nothing', () => {
    const {result, rerender} = renderHook(() => usePlanUsage('org'));

    expect(result.current).toEqual({venues: undefined, users: undefined, floorPlans: undefined});

    Object.assign(known, {users: [{}, {}, {}], venues: [{id: 'a'}, {id: 'b'}], venuesResolved: true});
    rerender();
    expect(result.current).toEqual({venues: 2, users: 3, floorPlans: 2});
});
