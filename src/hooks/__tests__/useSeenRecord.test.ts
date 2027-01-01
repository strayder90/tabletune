import {renderHook} from '@testing-library/react';
import {describe, expect, test} from 'vitest';

import {rememberSeen, useSeenRecord} from '@/hooks/useSeenRecord';
import {ChangedMeanwhileError} from '@/services/errors';

describe('what people last saw in a form', () => {
    const atFirst: {booking?: {id: string; guests: number; notes: string}} = {booking: {id: 'a', guests: 2, notes: ''}};
    const open = (changing: string[]) => renderHook(
        ({booking}: typeof atFirst) => useSeenRecord(booking, (key) => changing.includes(key)), {initialProps: atFirst}
    );

    test('follows a colleague, except for a field that is being changed', () => {
        const {result, rerender} = open(['guests']);

        rerender({booking: {id: 'a', guests: 4, notes: 'Window'}});
        expect(result.current.current).toEqual({id: 'a', guests: 2, notes: 'Window'});
    });

    test('starts anew for another booking, and for the same one that is opened again', () => {
        const {result, rerender} = open(['guests']);

        rerender({booking: {id: 'b', guests: 6, notes: ''}});
        expect(result.current.current).toEqual({id: 'b', guests: 6, notes: ''});
        rerender({});
        rerender({booking: {id: 'b', guests: 8, notes: ''}});
        expect(result.current.current).toMatchObject({guests: 8});
    });

    test('takes over what the message about a colleague has said, and nothing from other errors', () => {
        const seen = {current: {id: 'a', guests: 2}};
        const closed = {current: undefined};

        rememberSeen(new Error('offline'), seen);
        expect(seen.current).toEqual({id: 'a', guests: 2});
        rememberSeen(new ChangedMeanwhileError({guests: 4}), seen, closed);
        expect([seen.current, closed.current]).toEqual([{id: 'a', guests: 4}, undefined]);
    });
});
