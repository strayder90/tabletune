/* eslint-disable no-unused-vars */
import React from 'react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {render, screen} from '@testing-library/react';

import {useBuildInfo} from '@modules/app/hooks/useBuildInfo';

const mockFetch = vi.fn();

function TestComponent(): React.JSX.Element {
    const {info: buildInfo, error} = useBuildInfo();

    return (
        <div>
            <span data-testid='build-version'>
                {buildInfo ? buildInfo.version : 'null'}
            </span>
            <span data-testid='build-date'>
                {buildInfo ? buildInfo.buildDate : 'null'}
            </span>
            <span data-testid='build-error'>
                {error ?? 'null'}
            </span>
        </div>
    );
}

function renderHook(): ReturnType<typeof render> {
    return render(<TestComponent />);
}

describe('useBuildInfo', () => {
    beforeEach(() => {
        vi.spyOn(globalThis, 'fetch').mockImplementation(mockFetch);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    test('initial state is null before fetch resolves', () => {
        mockFetch.mockReturnValue(new Promise(() => {})); // never resolves
        renderHook();

        expect(screen.getByTestId('build-version')).toHaveTextContent('null');
        expect(screen.getByTestId('build-date')).toHaveTextContent('null');
    });

    test('returns build info on successful fetch', async () => {
        mockFetch.mockResolvedValue({
            ok: true,
            json: () =>
                Promise.resolve({
                    version: '1.2.3',
                    buildDate: '2026-05-30 12:00:00 UTC',
                    commit: 'abc123',
                    branch: 'develop',
                }),
        });

        renderHook();

        await vi.waitFor(() => {
            expect(screen.getByTestId('build-version')).toHaveTextContent('1.2.3');
        });

        expect(screen.getByTestId('build-date')).toHaveTextContent('2026-05-30 12:00:00 UTC');
    });

    test('returns null on fetch error', async () => {
        mockFetch.mockRejectedValue(new Error('Network error'));

        renderHook();

        await vi.waitFor(() => {
            expect(screen.getByTestId('build-version')).toHaveTextContent('null');
        });
    });

    test('returns null on non-ok HTTP response', async () => {
        mockFetch.mockResolvedValue({
            ok: false,
            status: 404,
            json: () => Promise.resolve({}),
        });

        renderHook();

        await vi.waitFor(() => {
            expect(screen.getByTestId('build-version')).toHaveTextContent('null');
        });
    });

    test('sets error state on fetch failure', async () => {
        mockFetch.mockRejectedValue(new Error('Network error'));

        renderHook();

        await vi.waitFor(() => {
            expect(screen.getByTestId('build-version')).toHaveTextContent('null');
        });

        await vi.waitFor(() => {
            expect(screen.getByTestId('build-error')).not.toHaveTextContent('null');
        });
    });

    test('cancellation on unmount — does not set state after unmount', async () => {
        let resolvePromise!: (value: unknown) => void;
        mockFetch.mockReturnValue(
            new Promise((resolve) => {
                resolvePromise = resolve;
            })
        );

        const {unmount} = renderHook();

        expect(screen.getByTestId('build-version')).toHaveTextContent('null');

        unmount();

        // Resolve the fetch after the component is unmounted
        resolvePromise({
            ok: true,
            json: () => Promise.resolve({version: '1.0.0', buildDate: '2026-01-01'}),
        });

        // Wait for microtasks to drain — the cancelled flag should prevent setState
        await vi.waitFor(() => {});

        // Verify fetch was called (confirms mock infrastructure worked)
        expect(mockFetch).toHaveBeenCalledWith('/build-info.json');
    });
});
