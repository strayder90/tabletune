import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {render} from '@testing-library/react';

const mockDispatch = vi.hoisted(() => vi.fn());
const mockInitializeAuthState = vi.hoisted(() => vi.fn());
const mockTeardownAuthStateListener = vi.hoisted(() => vi.fn());

vi.mock('@redux/hooks', () => ({
    useAppDispatch: () => mockDispatch,
}));

vi.mock('@redux/authentication/authenticationActions', () => ({
    initializeAuthState: mockInitializeAuthState,
    teardownAuthStateListener: mockTeardownAuthStateListener,
}));

import AuthStateBootstrap from '@modules/authorization/components/AuthStateBootstrap';

describe('AuthStateBootstrap', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('renders null', () => {
        const {container} = render(<AuthStateBootstrap />);
        expect(container.innerHTML).toBe('');
    });

    test('dispatches initializeAuthState on mount', () => {
        render(<AuthStateBootstrap />);
        expect(mockDispatch).toHaveBeenCalledWith(mockInitializeAuthState());
    });

    test('calls teardownAuthStateListener on unmount', () => {
        const {unmount} = render(<AuthStateBootstrap />);
        unmount();
        expect(mockTeardownAuthStateListener).toHaveBeenCalledTimes(1);
    });
});
