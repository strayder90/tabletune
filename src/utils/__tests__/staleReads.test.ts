import {QueryClient, QueryObserver} from '@tanstack/react-query';
import {afterEach, describe, expect, test, vi} from 'vitest';

import {staleReads} from '@/utils/react-query/staleReads';

const client = new QueryClient({defaultOptions: {queries: {retry: false}}});
const closers: (() => void)[] = [];

/** A list on screen that shows what it loaded before. */
function show(name: string, read = vi.fn().mockResolvedValue(name)) {
    const observer = new QueryObserver(client, {queryKey: [name], queryFn: read, initialData: 'old', staleTime: Infinity});
    const close = observer.subscribe(() => undefined);
    const query = client.getQueryCache().find<unknown, unknown, unknown>({queryKey: [name]})!;

    closers.push(close, () => staleReads.answered(query));
    staleReads.add(query);

    return {read, close, query};
}

describe('lists that could not be refreshed', () => {
    afterEach(() => {
        closers.splice(0).forEach((close) => close());
        client.clear();
    });

    test('an answer for one says nothing about the others', () => {
        const [guests, tables] = [show('guests'), show('tables')];

        staleReads.answered(guests.query);
        expect(staleReads.isOnScreen()).toBe(true);
        staleReads.reported(['tables']);
        expect(staleReads.isOnScreen()).toBe(false);
        expect(tables.read).not.toHaveBeenCalled();
    });

    test('one that nobody looks at any more is not asked again and does not count', async () => {
        const [left, open] = [show('left'), show('open')];

        left.close();
        staleReads.refetch();
        await vi.waitFor(() => expect(open.read).toHaveBeenCalledOnce());
        expect(left.read).not.toHaveBeenCalled();
        staleReads.answered(open.query);
        expect(staleReads.isOnScreen()).toBe(false);
    });

    test('a second failure changes nothing', async () => {
        const {read} = show('guests', vi.fn().mockRejectedValue(new Error('offline')));

        staleReads.refetch();
        await vi.waitFor(() => expect(read).toHaveBeenCalledOnce());
        expect(staleReads.isOnScreen()).toBe(true);
    });
});
