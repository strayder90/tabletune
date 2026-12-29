import {renderHook} from '@testing-library/react';
import {describe, expect, test} from 'vitest';

import {useGrowingList} from '@/hooks/useGrowingList';

const rows = (count: number) => Array.from({length: count}, (_, index) => index);

function renderList(count: number) {
    const drawn: number[] = [];
    const view = renderHook(({count, listId}) => {
        const shown = useGrowingList(rows(count), listId);
        drawn.push(shown.length);

        return shown;
    }, {initialProps: {count, listId: 'today'}});

    return {...view, drawn};
}

describe('useGrowingList', () => {
    test('shows the first screen at once and then the rest, in portions and in order', () => {
        const {result, drawn} = renderList(50);

        expect(drawn[0]).toBe(15);
        expect(drawn.every((count, index) => index === 0 || count - drawn[index - 1]! <= 20)).toBe(true);
        expect(result.current).toEqual(rows(50));
    });

    test('shows a short list completely from the start', () => {
        expect(renderList(15).drawn).toEqual([15]);
    });

    test('starts another list from the top, but keeps a list whole when a live change makes it longer', () => {
        const {rerender, result, drawn} = renderList(50);

        drawn.length = 0;
        rerender({count: 51, listId: 'today'});
        expect(drawn[0]).toBe(51);

        drawn.length = 0;
        rerender({count: 50, listId: 'tomorrow'});
        expect(drawn[0]).toBe(15);
        expect(result.current).toHaveLength(50);
    });
});
