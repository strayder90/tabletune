import {hashKey} from '@tanstack/react-query';
import type {Query, QueryKey} from '@tanstack/react-query';

type AnyQuery = Query<unknown, unknown, unknown>;

/** Queries that still show what they loaded before, because the last refresh found no connection. Usually empty. */
const stale = new Set<AnyQuery>();
const listeners = new Set<() => void>();

const tell = () => { for (const listener of listeners) listener(); };

export const staleReads = {
    add(query: AnyQuery): void {
        stale.add(query);
        tell();
    },
    /** An answer of one query says nothing about the others, but those that nobody looks at any more don't count. */
    answered(query: AnyQuery): void {
        if (!stale.size) return;

        for (const other of stale) {
            if (other === query || !other.isActive()) stale.delete(other);
        }
        tell();
    },
    /** The same for an answer that came by itself, from a listener. */
    reported(queryKey: QueryKey): void {
        const query = stale.size ? [...stale].find(({queryHash}) => queryHash === hashKey(queryKey)) : undefined;

        if (query) staleReads.answered(query);
    },
    isOnScreen: (): boolean => [...stale].some((query) => query.isActive()),
    refetch(): void {
        for (const query of stale) if (query.isActive()) void query.fetch().catch(() => undefined);
    },
    subscribe(listener: () => void): () => void {
        listeners.add(listener);

        return () => { listeners.delete(listener); };
    },
};
