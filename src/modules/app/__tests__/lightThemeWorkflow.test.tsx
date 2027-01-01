/** Every page in the bright theme. The other whole-app tests run in the dark one. */
import {act, fireEvent, screen} from '@testing-library/react';
import {afterEach, beforeEach, expect, test, vi} from 'vitest';

import {noonToday} from '@/testing/eventTimes';
import {createFakeFirestore, type FakeFirestore} from '@/testing/fakeFirestore';
import {openApp, seedOrganization} from '@/testing/openApp';
import {savedBookings} from '@/testing/savedBookings';

const world = vi.hoisted(() => ({db: undefined as unknown}));
const db = () => world.db as FakeFirestore;

vi.mock('firebase/firestore', async (original) => (await import('@/testing/firestoreStandIn')).standIn(original, world));
vi.mock('@modules/floorEditor/components/FloorCanvas', () => import('@/testing/FloorCanvasStandIn'));

function usePhone() {
    const matchMedia = window.matchMedia.bind(window);

    vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({...matchMedia(query), matches: query.includes('max-width') || matchMedia(query).matches}));
}

beforeEach(() => {
    vi.useFakeTimers({toFake: ['Date'], now: noonToday()});
    localStorage.setItem('tabletune.theme', 'light');
    world.db = createFakeFirestore();
    seedOrganization(db());
    savedBookings(db()).gala();
    savedBookings(db()).party('Bo');
    savedBookings(db()).dinner('Ada');
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    localStorage.removeItem('tabletune.theme');
});

test.each([
    ['/dashboard', /Free1Reserved1/], ['/analytics', /Analytics/], ['/operations/events', /No event is running now/], ['/operations/reservations?eventId=gala', /Bo Kos/],
    ['/operations/reservations?mode=restaurant', /Ada Kos/], ['/operations/schedule', /Ada/], ['/operations/tables/events/gala/manage', /Table 2.*Bo Kos/],
    ['/operations/reservations/floor/hall', /t1 reserved/], ['/floor-maps', /Hall/], ['/venues', /Harbour Bar/], ['/admin/staff', /Olga Member/], ['/admin/roles', /Roles/],
    ['/floor-maps/floors/hall/edit', /Hall/], ['/admin/settings', /Settings/], ['/operations/tables', /Gala/],
])('%s shows its data', async (path, content) => {
    await openApp(path);

    expect(document.body.textContent).toMatch(content);
    expect(screen.queryByText(/Something went wrong|Unable to load/)).not.toBeInTheDocument();
});

test.each([
    ['/dashboard', /Free1Reserved1/], ['/operations/reservations?eventId=gala', /Bo Kos/], ['/operations/schedule', /Ada Kos/], ['/floor-maps', /Hall/], ['/admin/staff', /Olga Member/],
])('%s shows its data on a phone', async (path, content) => {
    usePhone();
    await openApp(path);

    expect(document.body.textContent).toMatch(content);
});

test('on a phone the filters of the report open and mark that something was chosen', async () => {
    usePhone();
    const app = await openApp('/analytics');
    await act(async () => { fireEvent.click(screen.getByRole('button', {name: /^Filters/})); });
    fireEvent.change(await screen.findByRole('combobox', {name: /Date|Period|Range/}), {target: {value: 'thisMonth'}});
    await app.settle();
    await act(async () => { fireEvent.click(screen.getByRole('button', {name: 'Close filters'})); });

    expect(await screen.findByRole('button', {name: /^Filters •/})).toBeInTheDocument();
});

test('the events to choose from are listed with their day', async () => {
    await openApp('/operations/reservations?eventId=gala');
    fireEvent.mouseDown(screen.getAllByRole('combobox').find(({textContent}) => textContent?.includes('Gala'))!);

    expect(screen.getByRole('option', {name: /Gala/})).toHaveTextContent(/Today/);
});
