import type {ReactNode} from 'react';
import {act, renderHook, waitFor} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {useActiveVenues} from '@/utils/react-query/useFirestoreCollection';
import {useVenue} from '@/utils/react-query/useFirestoreDocument';
import {useUpdateVenueProfile} from '@/utils/react-query/useFirestoreMutation';

const firestore = vi.hoisted(() => ({
    collection: vi.fn(() => 'venues-ref'),
    where: vi.fn(() => 'active-filter'),
    query: vi.fn(() => 'active-query'),
    doc: vi.fn(() => 'venue-ref'),
    getDocsFromServer: vi.fn(async () => ({docs: []})),
    getDoc: vi.fn(async () => ({exists: () => true})),
    setDoc: vi.fn(async () => undefined),
}));

vi.mock('firebase/firestore', () => firestore);
vi.mock('@/firebase/firebase', () => ({db: {}}));

function createWrapper() {
    const client = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});

    return {
        client,
        wrapper: ({children}: {children: ReactNode}) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
    };
}

describe('Firestore query examples', () => {
    beforeEach(() => vi.clearAllMocks());

    test('fetches active venues and allows an unfiltered collection', async () => {
        const {wrapper} = createWrapper();
        const {result} = renderHook(() => useActiveVenues(), {wrapper});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(firestore.where).toHaveBeenCalledWith('active', '==', true);
        expect(firestore.getDocsFromServer).toHaveBeenCalledWith('active-query');

        const unfiltered = createWrapper();
        const all = renderHook(() => useActiveVenues(false), {wrapper: unfiltered.wrapper});
        await waitFor(() => expect(all.result.current.isSuccess).toBe(true));
        expect(firestore.getDocsFromServer).toHaveBeenCalledWith('venues-ref');
    });

    test('fetches a venue document under its query key', async () => {
        const {wrapper, client} = createWrapper();
        const {result} = renderHook(() => useVenue('v1'), {wrapper});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(firestore.getDoc).toHaveBeenCalledWith('venue-ref');
        expect(client.getQueryData(['venues', 'v1'])).toBe(result.current.data);
    });

    test('writes the venue and invalidates venue queries', async () => {
        const {wrapper, client} = createWrapper();
        const invalidate = vi.spyOn(client, 'invalidateQueries');
        const {result} = renderHook(() => useUpdateVenueProfile('v1'), {wrapper});

        await act(async () => result.current.mutateAsync({name: 'Main'}));
        expect(firestore.setDoc).toHaveBeenCalledWith('venue-ref', {name: 'Main'}, {merge: true});
        expect(invalidate).toHaveBeenCalledWith({queryKey: ['venues']});
    });

    test('a refused save reaches the page and leaves what it shows alone', async () => {
        const {client, wrapper} = createWrapper();
        const {result} = renderHook(() => useUpdateVenueProfile('v1'), {wrapper});
        const invalidate = vi.spyOn(client, 'invalidateQueries');

        firestore.setDoc.mockRejectedValueOnce(new Error('refused'));
        await act(() => expect(result.current.mutateAsync({name: 'Main'})).rejects.toThrow('refused'));
        expect(invalidate).not.toHaveBeenCalled();
    });
});
