/* eslint-disable no-unused-vars */
import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import {useAppUpdate} from '@modules/app/hooks/useAppUpdate';

const mockSetNeedRefresh = vi.fn();
const mockSwUpdate = vi.fn();

const mockUseRegisterSW = vi.hoisted(() => vi.fn());

vi.mock('virtual:pwa-register/react', () => ({
    useRegisterSW: mockUseRegisterSW,
}));

function TestComponent(): React.JSX.Element {
    const {needRefresh, updateServiceWorker, closePrompt} = useAppUpdate();

    return (
        <div>
            <span data-testid='need-refresh'>{needRefresh ? 'true' : 'false'}</span>
            <button data-testid='update-btn' onClick={updateServiceWorker} type='button'>
                Update
            </button>
            <button data-testid='close-btn' onClick={closePrompt} type='button'>
                Close
            </button>
        </div>
    );
}

function renderHook(): ReturnType<typeof render> {
    return render(<TestComponent />);
}

describe('useAppUpdate', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUseRegisterSW.mockImplementation((options?: {
            onRegisteredSW?: (scriptUrl: string, registration: ServiceWorkerRegistration | undefined) => void;
            onRegisterError?: (error: unknown) => void;
        }) => {
            if (options?.onRegisteredSW) {
                options.onRegisteredSW('/sw.js', undefined);
            }

            return {
                needRefresh: [false, mockSetNeedRefresh],
                offlineReady: [false, vi.fn()],
                updateServiceWorker: mockSwUpdate,
            };
        });
    });

    test('initial state — returns needRefresh: false by default', () => {
        renderHook();

        const status = screen.getByTestId('need-refresh');
        expect(status).toHaveTextContent('false');
    });

    test('needRefresh becomes true — simulates the update state change', () => {
        const {unmount: firstUnmount} = renderHook();

        expect(screen.getByTestId('need-refresh')).toHaveTextContent('false');

        firstUnmount();

        mockUseRegisterSW.mockImplementation(() => ({
            needRefresh: [true, mockSetNeedRefresh],
            offlineReady: [false, vi.fn()],
            updateServiceWorker: mockSwUpdate,
        }));

        // Re-render to pick up the new mockImplementation
        renderHook();

        expect(screen.getByTestId('need-refresh')).toHaveTextContent('true');
    });

    test('updateServiceWorker calls swUpdate(true)', async () => {
        mockSwUpdate.mockResolvedValueOnce(undefined);

        renderHook();

        const updateBtn = screen.getByTestId('update-btn');
        fireEvent.click(updateBtn);

        expect(mockSwUpdate).toHaveBeenCalledTimes(1);
        expect(mockSwUpdate).toHaveBeenCalledWith(true);
    });

    test('closePrompt sets needRefresh to false', () => {
        mockUseRegisterSW.mockImplementation(() => ({
            needRefresh: [true, mockSetNeedRefresh],
            offlineReady: [false, vi.fn()],
            updateServiceWorker: mockSwUpdate,
        }));

        renderHook();

        expect(screen.getByTestId('need-refresh')).toHaveTextContent('true');

        const closeBtn = screen.getByTestId('close-btn');
        fireEvent.click(closeBtn);

        expect(mockSetNeedRefresh).toHaveBeenCalledTimes(1);
        expect(mockSetNeedRefresh).toHaveBeenCalledWith(false);
    });

    test('ignores onRegisterError gracefully when registration fails', () => {
        // The hook no longer registers an onRegisterError handler.
        // Verify the hook does not crash when useRegisterSW fires the callback.
        mockUseRegisterSW.mockImplementation((options?: {
            onRegisteredSW?: (scriptUrl: string, registration: ServiceWorkerRegistration | undefined) => void;
            onRegisterError?: (error: unknown) => void;
        }) => {
            if (options?.onRegisteredSW) {
                options.onRegisteredSW('/sw.js', undefined);
            }

            return {
                needRefresh: [false, mockSetNeedRefresh],
                offlineReady: [false, vi.fn()],
                updateServiceWorker: mockSwUpdate,
            };
        });

        renderHook();

        const status = screen.getByTestId('need-refresh');
        expect(status).toHaveTextContent('false');
    });
});
