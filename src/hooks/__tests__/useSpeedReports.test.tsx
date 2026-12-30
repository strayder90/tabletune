import {QueryClient, QueryClientProvider, useMutation, useQuery} from '@tanstack/react-query';
import {act, fireEvent, render, screen} from '@testing-library/react';
import {Link, MemoryRouter, useLocation} from 'react-router-dom';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {useSpeedReports} from '@/hooks/useSpeedReports';

const service = vi.hoisted(() => ({isSpeedReported: vi.fn(), reportSpeed: vi.fn()}));

vi.mock('@/services/speedReports', () => service);

const findPage = (pathname: string) => pathname === '/' ? undefined : pathname.replace(/\d+/, ':id');
let answer: (value: string) => void;
let save: () => Promise<void>;

function Speed() {
    useSpeedReports(findPage);

    return null;
}

function Page() {
    const {pathname} = useLocation();
    const {data} = useQuery({queryKey: [pathname], queryFn: () => new Promise<string>((resolve) => { answer = resolve; })});
    const named = useMutation({mutationFn: () => save(), meta: {speedName: 'Delete a booking'}});
    const unnamed = useMutation({mutationFn: () => save()});

    return (
        <>
            <p>{data ?? 'Loading'}</p>
            <div role='progressbar' aria-valuenow={30} />
            <Link to='/venues/7/edit'>Venue</Link>
            <button onClick={() => named.mutate()}>Delete</button>
            <button onClick={() => unnamed.mutate()}>Other</button>
        </>
    );
}

function open(address = '/dashboard') {
    return render(
        <QueryClientProvider client={new QueryClient({defaultOptions: {queries: {retry: false}}})}>
            <MemoryRouter initialEntries={[address]}><Speed /><Page /></MemoryRouter>
        </QueryClientProvider>
    );
}

const pass = (milliseconds: number) => act(() => vi.advanceTimersByTimeAsync(milliseconds));
const names = () => service.reportSpeed.mock.calls.map(([name]) => name as string);

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    service.isSpeedReported.mockReturnValue(true);
    save = () => Promise.resolve();
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('the time until a page is there', () => {
    test('ends with its data and not before, and the start of the app counts from the very beginning', async () => {
        open();
        await pass(3_000);
        expect(service.reportSpeed).not.toHaveBeenCalled();

        answer('Tonight');
        await pass(100);

        expect(names()).toEqual(['Start /dashboard']);
        const [, start, milliseconds] = service.reportSpeed.mock.calls[0] as [string, number, number];

        expect(start).toBe(0);
        expect(milliseconds).toBeGreaterThanOrEqual(3_000);
    });

    test('begins for the next page with the tap, and names the page without the id', async () => {
        open();
        answer('Tonight');
        await pass(1_000);
        const tappedAt = performance.now();

        fireEvent.click(screen.getByText('Venue'));
        await pass(400);
        answer('Riverside');
        await pass(100);

        expect(names()).toEqual(['Start /dashboard', 'Open /venues/:id/edit']);
        const [, start, milliseconds] = service.reportSpeed.mock.calls[1] as [string, number, number];

        expect(start + milliseconds - tappedAt).toBeGreaterThanOrEqual(400);
        expect(start + milliseconds - tappedAt).toBeLessThan(600);
    });

    test('is reported as it is after a minute, because such a page is the one to know about', async () => {
        open();
        await pass(61_000);

        expect(names()).toEqual(['Start /dashboard']);
        expect(service.reportSpeed.mock.calls[0]![2]).toBeGreaterThan(60_000);
    });

    test('is not reported when somebody looks at something else meanwhile', async () => {
        open();
        vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
        fireEvent(document, new Event('visibilitychange'));
        answer('Tonight');
        await pass(1_000);

        expect(service.reportSpeed).not.toHaveBeenCalled();
    });

    test('is not reported for an address that only leads on', async () => {
        open('/');
        answer('Tonight');
        await pass(1_000);

        expect(service.reportSpeed).not.toHaveBeenCalled();
    });
});

describe('the time until a change is saved', () => {
    test.each([
        ['saved', () => new Promise<void>((resolve) => { setTimeout(resolve, 700); })],
        ['failed', () => new Promise<void>((_, reject) => { setTimeout(() => reject(new Error('Taken')), 700); })],
    ])('says that it was %s', async (result, saving) => {
        save = saving;
        open('/');
        fireEvent.click(screen.getByText('Delete'));
        await pass(1_000);

        expect(service.reportSpeed).toHaveBeenCalledExactlyOnceWith('Delete a booking', expect.any(Number), 700, {result});
    });

    test('is only reported for changes that have a name', async () => {
        open('/');
        fireEvent.click(screen.getByText('Other'));
        await pass(1_000);

        expect(service.reportSpeed).not.toHaveBeenCalled();
    });
});

test('nothing is measured where nothing is reported', async () => {
    service.isSpeedReported.mockReturnValue(false);
    open();
    answer('Tonight');
    fireEvent.click(screen.getByText('Delete'));
    await pass(1_000);

    expect(service.reportSpeed).not.toHaveBeenCalled();
});
