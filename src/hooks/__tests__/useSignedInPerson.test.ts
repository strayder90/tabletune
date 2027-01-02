import {renderHook} from '@testing-library/react';
import {beforeEach, expect, test, vi} from 'vitest';

import {useSignedInPerson} from '@/hooks/useSignedInPerson';

const account = vi.hoisted(() => vi.fn());
const profile = vi.hoisted(() => vi.fn());
const role = vi.hoisted(() => vi.fn());

vi.mock('@redux/hooks', () => ({useAppSelector: account}));
vi.mock('@/hooks/users.hooks', () => ({useUser: (uid?: string) => ({data: uid ? profile() : undefined})}));
vi.mock('@/hooks/roles.hooks', () => ({useRole: (id?: string | null) => ({data: id ? role(id) : undefined})}));

const person = () => renderHook(() => useSignedInPerson()).result.current;

beforeEach(() => {
    vi.resetAllMocks();
    account.mockReturnValue({uid: 'u1', email: 'darklord@venue.com', name: null});
});

test('shows the name and email of the profile, not the address of the login', () => {
    profile.mockReturnValue({firstName: 'Ada', lastName: 'Lovelace', email: 'ada@venue.com', role: 'venue_owner'});

    expect(person()).toEqual({name: 'Ada Lovelace', email: 'ada@venue.com', role: 'Venue Owner'});
});

test.each([
    ['a custom role by its name', {name: 'Night shift'}, 'Night shift'],
    ['a default role by its level', {name: 'Renamed', kind: 'hostess'}, 'Hostess'],
    ['the level while the role cannot be read', undefined, 'Hostess'],
])('names %s', (_, stored, expected) => {
    profile.mockReturnValue({firstName: 'Ada', lastName: '', email: 'ada@venue.com', role: 'hostess', roleId: 'r1'});
    role.mockReturnValue(stored);

    expect(person()).toMatchObject({name: 'Ada', role: expected});
});

test('does not read a role document for an owner, who has none', () => {
    profile.mockReturnValue({firstName: 'Ada', lastName: 'Lovelace', email: 'ada@venue.com', role: 'venue_owner', roleId: 'old'});
    person();

    expect(role).not.toHaveBeenCalled();
});

test.each([
    [{uid: 'u1', email: 'john@venue.com'}, {name: 'John', email: 'john@venue.com', role: null}],
    [null, {name: 'Operator', email: null, role: null}],
])('falls back to the login when there is no profile', (signedIn, expected) => {
    account.mockReturnValue(signedIn);
    profile.mockReturnValue(null);

    expect(person()).toEqual(expected);
});
