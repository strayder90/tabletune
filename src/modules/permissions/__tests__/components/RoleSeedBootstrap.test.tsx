import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, render} from '@testing-library/react';
import {afterEach, beforeEach, expect, test, vi} from 'vitest';

import RoleSeedBootstrap from '@/modules/permissions/components/RoleSeedBootstrap';

const mocks = vi.hoisted(() => ({seed: vi.fn(), user: null as {uid: string} | null}));

vi.mock('@/modules/permissions/hooks/useRoleSeed', () => ({useRoleSeed: mocks.seed}));
vi.mock('@redux/hooks', () => ({useAppSelector: () => mocks.user}));

let client: QueryClient;
const pass = (milliseconds: number) => act(() => vi.advanceTimersByTimeAsync(milliseconds));
const app = () => <QueryClientProvider client={client}><RoleSeedBootstrap /></QueryClientProvider>;

/** A page that waits for its bookings. Answers with how they arrive. */
function loadBookings(): () => void {
    let arrive!: (bookings: string[]) => void;

    void client.prefetchQuery({queryKey: ['bookings'], queryFn: () => new Promise<string[]>((resolve) => { arrive = resolve; })});

    return () => arrive([]);
}

beforeEach(() => {
    vi.useFakeTimers();
    mocks.seed.mockReset();
    mocks.user = {uid: 'ada'};
    client = new QueryClient();
});

afterEach(() => {
    client.clear();
    vi.useRealTimers();
});

test('adds the default roles by itself, once the page has everything', async () => {
    const arrive = loadBookings();

    render(app());
    // A slow connection: the bookings alone take half a minute. Anything asked meanwhile would make Firestore start over.
    await pass(30_000);
    expect(mocks.seed).not.toHaveBeenCalled();

    arrive();
    await pass(1999);
    expect(mocks.seed).not.toHaveBeenCalled();
    await pass(1);
    expect(mocks.seed).toHaveBeenCalled();
});

test('waits again when the next page starts loading in between', async () => {
    render(app());
    await pass(1500);
    const arrive = loadBookings();

    await pass(5000);
    expect(mocks.seed).not.toHaveBeenCalled();
    arrive();
    await pass(2000);
    expect(mocks.seed).toHaveBeenCalled();
});

test('a page whose data is refused again and again does not keep the default roles away', async () => {
    const refused = () => client.fetchQuery({queryKey: ['bookings'], queryFn: () => Promise.reject(new Error('refused')), retry: 1, retryDelay: 1000}).catch(() => undefined);
    // A refused list is asked for again every half a minute, for as long as the page is open.
    const again = setInterval(() => void refused(), 30_000);

    void refused();
    render(app());
    await pass(2500);
    expect(mocks.seed).not.toHaveBeenCalled();
    await pass(1000);
    expect(mocks.seed).toHaveBeenCalled();
    clearInterval(again);
});

test('does nothing for somebody who signed out, and starts over for the next person', async () => {
    const {rerender} = render(app());

    await pass(1000);
    mocks.user = null;
    rerender(app());
    await pass(5000);
    expect(mocks.seed).not.toHaveBeenCalled();

    mocks.user = {uid: 'bob'};
    rerender(app());
    await pass(1999);
    expect(mocks.seed).not.toHaveBeenCalled();
    await pass(1);
    expect(mocks.seed).toHaveBeenCalled();
});
