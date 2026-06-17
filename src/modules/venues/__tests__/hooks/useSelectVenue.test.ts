import {describe, expect, test, vi, beforeEach} from 'vitest';
import {renderHook, act} from '@testing-library/react';

import {useSelectVenue} from '@modules/venues/hooks/useSelectVenue';

const mockUseAppDispatch = vi.hoisted(() => vi.fn());
const mockUseNavigate = vi.hoisted(() => vi.fn());
const mockDispatch = vi.fn();
const mockNavigate = vi.fn();

vi.mock('@redux/hooks', () => ({
    useAppDispatch: mockUseAppDispatch,
}));

vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');

    return {
        ...actual,
        useNavigate: mockUseNavigate,
    };
});

describe('useSelectVenue', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUseAppDispatch.mockReturnValue(mockDispatch);
        mockUseNavigate.mockReturnValue(mockNavigate);
    });

    test('dispatches selectVenue and navigates to dashboard', () => {
        const {result} = renderHook(() => useSelectVenue());

        act(() => {
            result.current('venue-123');
        });

        expect(mockDispatch).toHaveBeenCalledWith(
            expect.objectContaining({
                type: 'venue/selectVenue',
                payload: 'venue-123',
            })
        );
        expect(mockNavigate).toHaveBeenCalledWith('/dashboard', {replace: true});
    });

    test('returns a function', () => {
        const {result} = renderHook(() => useSelectVenue());

        expect(typeof result.current).toBe('function');
    });
});
