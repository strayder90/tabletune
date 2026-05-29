import {describe, expect, test} from 'vitest';
import {QueryClient} from '@tanstack/react-query';

import {queryClient} from '@utils/react-query/queryClient';

describe('queryClient', () => {
    test('is an instance of QueryClient', () => {
        expect(queryClient).toBeInstanceOf(QueryClient);
    });

    test('has default staleTime of 5 minutes', () => {
        const defaultOptions = queryClient.getDefaultOptions();
        expect(defaultOptions.queries?.staleTime).toBe(5 * 60 * 1000);
    });

    test('has default gcTime of 30 minutes', () => {
        const defaultOptions = queryClient.getDefaultOptions();
        expect(defaultOptions.queries?.gcTime).toBe(30 * 60 * 1000);
    });

    test('has retry set to 1', () => {
        const defaultOptions = queryClient.getDefaultOptions();
        expect(defaultOptions.queries?.retry).toBe(1);
    });

    test('has refetchOnWindowFocus enabled', () => {
        const defaultOptions = queryClient.getDefaultOptions();
        expect(defaultOptions.queries?.refetchOnWindowFocus).toBe(true);
    });
});
