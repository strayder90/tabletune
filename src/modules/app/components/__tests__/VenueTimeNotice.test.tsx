import {render, screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {beforeEach, expect, test, vi} from 'vitest';

import {createDenyAllGate, createPermissionGate} from '@/testing/permissionGate';
import VenueTimeNotice from '@modules/app/components/VenueTimeNotice';

const mocks = vi.hoisted(() => ({venue: {} as {id?: string; timeZone?: string}, can: true}));

vi.mock('@/hooks/useActiveVenue', () => ({useActiveVenue: () => mocks.venue}));
vi.mock('@/hooks/permissions.hooks', () => ({usePermissionGate: () => mocks.can ? createPermissionGate() : createDenyAllGate()}));

const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
// Never the time of this device: these two are eleven hours and more apart.
const elsewhere = ['Asia/Kolkata', 'America/New_York'].find((zone) => zone !== here)!;
const open = (withLink?: boolean) => render(<MemoryRouter><VenueTimeNotice withLink={withLink} /></MemoryRouter>);

beforeEach(() => {
    mocks.venue = {id: 'bar', timeZone: elsewhere};
    mocks.can = true;
});

test('warns when the clock of the venue differs from this device, and leads to the setting', () => {
    open(true);

    expect(screen.getByRole('alert')).toHaveTextContent(elsewhere.replaceAll('_', ' '));
    expect(screen.getByRole('link', {name: 'Timezone'})).toHaveAttribute('href', '/venues/bar/edit');
});

test('only informs where the setting cannot be changed', () => {
    mocks.can = false;
    open(true);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
});

test.each([['at the same time', {id: 'bar', timeZone: here}], ['without a venue', {timeZone: elsewhere}]])('stays quiet %s', (_, venue) => {
    mocks.venue = venue;
    open();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('has no way to the setting on a page that is not about venues', () => {
    open();
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
});
