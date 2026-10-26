import {act, renderHook} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {useSendPasswordReset} from '@modules/settings/hooks/useSendPasswordReset';

interface AuthState {
    isPending: boolean;
    error: {code: string; message: string} | null;
}

const {mockSendResetEmail, mockReset, authState} = vi.hoisted(() => ({
    mockSendResetEmail: vi.fn(),
    mockReset: vi.fn(),
    authState: {isPending: false, error: null} as AuthState,
}));

vi.mock('@/hooks/account.hooks', () => ({
    useSendPasswordResetEmail: () => ({
        sendResetEmail: mockSendResetEmail,
        isPending: authState.isPending,
        error: authState.error,
        reset: mockReset,
    }),
}));

const ACCOUNT_EMAIL = 'ada@tabletune.test';

describe('useSendPasswordReset', () => {
    beforeEach(() => {
        mockSendResetEmail.mockReset();
        mockSendResetEmail.mockResolvedValue(undefined);
        mockReset.mockReset();
        authState.isPending = false;
        authState.error = null;
    });

    test('given the account address, when the reset is sent, then the previous error is cleared first and the exact address is used', async () => {
        // GIVEN the signed-in account's own address
        const {result} = renderHook(() => useSendPasswordReset('ada@tabletune.test'));

        // WHEN the reset link is requested
        await act(async () => {
            await result.current.sendReset();
        });

        // THEN the stale failure is cleared before the send, to the account address
        expect(mockReset).toHaveBeenCalledTimes(1);
        expect(mockReset.mock.invocationCallOrder[0]).toBeLessThan(mockSendResetEmail.mock.invocationCallOrder[0]);
        expect(mockSendResetEmail).toHaveBeenCalledWith('ada@tabletune.test');
        expect(result.current.isSent).toBe(true);
        expect(result.current.error).toBeNull();
    });

    test('given no send has happened, when the hook renders, then nothing claims a send', () => {
        const {result} = renderHook(() => useSendPasswordReset('ada@tabletune.test'));

        expect(result.current.isSent).toBe(false);
        expect(result.current.error).toBeNull();
        expect(result.current.isPending).toBe(false);
    });

    test('given the send fails, when the hook settles, then the failure message is surfaced and isSent stays false', () => {
        authState.error = {code: 'auth/network-request-failed', message: 'Network error'};

        const {result} = renderHook(() => useSendPasswordReset('ada@tabletune.test'));

        expect(result.current.error).toBe('Network error');
        expect(result.current.isSent).toBe(false);
    });

    test('given a still-running send, when the hook renders, then pending is passed through and isSent stays false', async () => {
        authState.isPending = true;

        const {result} = renderHook(() => useSendPasswordReset('ada@tabletune.test'));

        await act(async () => {
            await result.current.sendReset();
        });

        expect(result.current.isPending).toBe(true);
        expect(result.current.isSent).toBe(false);
    });

    test('given a successful send followed by a failure, when the hook settles, then the stale success is cleared', async () => {
        const {result, rerender} = renderHook(() => useSendPasswordReset('ada@tabletune.test'));

        // GIVEN a send that succeeded
        await act(async () => {
            await result.current.sendReset();
        });

        expect(result.current.isSent).toBe(true);

        // WHEN the next attempt fails. The mocked auth layer stores the failure
        // (its `reset()` already cleared the previous one), and the re-render
        // that follows reads it back out of the hook.
        mockSendResetEmail.mockImplementation(() => {
            authState.error = {code: 'auth/too-many-requests', message: 'Too many attempts'};

            return Promise.resolve();
        });

        await act(async () => {
            await result.current.sendReset();
        });

        rerender();

        // THEN the stale success cannot sit above the fresh failure
        expect(result.current.isSent).toBe(false);
        expect(result.current.error).toBe('Too many attempts');
    });

    test('given the reset surface, when the hook renders, then it exposes the documented shape', () => {
        const {result} = renderHook(() => useSendPasswordReset('ada@tabletune.test'));

        expect(Object.keys(result.current).sort()).toEqual(['error', 'isPending', 'isSent', 'sendReset']);
    });
});
