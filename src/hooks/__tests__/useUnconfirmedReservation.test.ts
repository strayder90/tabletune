import {act, renderHook, waitFor} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {FirestoreServiceError, UNCONFIRMED_CODE} from '@/services/errors';
import {UnconfirmedReservationError} from '@/services/reservation-transactions';
import {useUnconfirmedReservation} from '@/hooks/useUnconfirmedReservation';

import {createWrapper} from './testUtils';

const mocks = vi.hoisted(() => ({find: vi.fn()}));

vi.mock('@/services/reservation-transactions', async (original) => ({
    ...await original<typeof import('@/services/reservation-transactions')>(), findUnconfirmedReservation: mocks.find,
}));

const [onFound, onMissing] = [vi.fn(), vi.fn()];
const start = () => {
    const {result} = renderHook(() => useUnconfirmedReservation({onFound, onMissing}), {wrapper: createWrapper()});

    act(() => result.current.remember(new UnconfirmedReservationError('booking-1')));

    return {result, check: () => act(() => { result.current.action!.onClick(); })};
};

describe('useUnconfirmedReservation', () => {
    beforeEach(() => { vi.resetAllMocks(); });

    test('asks about the very booking that got lost, and finishes when it is there', async () => {
        mocks.find.mockResolvedValue(true);
        const {result, check} = start();

        check();
        await waitFor(() => expect(onFound).toHaveBeenCalledOnce());
        expect(mocks.find).toHaveBeenCalledWith('booking-1');
        expect(onMissing).not.toHaveBeenCalled();
        expect(result.current.action).toBeUndefined();
    });

    test('lets the form save again only when the booking is not there', async () => {
        mocks.find.mockResolvedValue(false);
        const {result, check} = start();

        check();
        await waitFor(() => expect(onMissing).toHaveBeenCalledOnce());
        expect(onFound).not.toHaveBeenCalled();
        expect(result.current.action).toBeUndefined();
    });

    test('still without an answer it decides nothing and can be asked again', async () => {
        mocks.find.mockRejectedValueOnce(new UnconfirmedReservationError('booking-1')).mockResolvedValueOnce(true);
        const {result, check} = start();

        check();
        await waitFor(() => expect(result.current.action?.label).toBe('No answer. Check again'));
        expect(onFound).not.toHaveBeenCalled();
        expect(onMissing).not.toHaveBeenCalled();

        check();
        await waitFor(() => expect(onFound).toHaveBeenCalledOnce());
    });

    test('an answer that comes after the form was closed does nothing to the next guest in it', async () => {
        let answer = (_isThere: boolean) => undefined as void;

        mocks.find.mockReturnValue(new Promise<boolean>((resolve) => { answer = resolve; }));
        const {result, check} = start();

        check();
        await waitFor(() => expect(result.current.action).toMatchObject({label: 'Checking...', busy: true}));
        act(() => result.current.forget());
        expect(result.current.action).toBeUndefined();
        await act(async () => { answer(true); });
        expect(onFound).not.toHaveBeenCalled();
        expect(onMissing).not.toHaveBeenCalled();
    });

    test.each([['a refusal', new FirestoreServiceError('permission-denied', 'x')], ['a changed booking', new FirestoreServiceError(UNCONFIRMED_CODE, 'x')]])('offers nothing to look up after %s', (_, cause) => {
        const {result} = start();

        act(() => result.current.remember(cause));
        expect(result.current.action).toBeUndefined();
    });
});
