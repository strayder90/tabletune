import {describe, expect, test} from 'vitest';
import {renderHook, act} from '@testing-library/react';

import {useSelection} from '@modules/floorEditor/hooks/useSelection';

describe('useSelection', () => {
    test('starts with no selection', () => {
        const {result} = renderHook(() => useSelection());

        expect(result.current.selectedTableId).toBeNull();
    });

    test('selectTable sets selectedTableId', () => {
        const {result} = renderHook(() => useSelection());

        act(() => {
            result.current.selectTable('table-1');
        });

        expect(result.current.selectedTableId).toBe('table-1');
    });

    test('selectTable toggles off when same id passed again', () => {
        const {result} = renderHook(() => useSelection());

        act(() => {
            result.current.selectTable('table-1');
        });
        expect(result.current.selectedTableId).toBe('table-1');

        act(() => {
            result.current.selectTable('table-1');
        });
        expect(result.current.selectedTableId).toBeNull();
    });

    test('selectTable switches to new id when different id passed', () => {
        const {result} = renderHook(() => useSelection());

        act(() => {
            result.current.selectTable('table-1');
        });
        expect(result.current.selectedTableId).toBe('table-1');

        act(() => {
            result.current.selectTable('table-2');
        });
        expect(result.current.selectedTableId).toBe('table-2');
    });

    test('deselect sets selectedTableId to null', () => {
        const {result} = renderHook(() => useSelection());

        act(() => {
            result.current.selectTable('table-1');
        });
        expect(result.current.selectedTableId).toBe('table-1');

        act(() => {
            result.current.deselect();
        });
        expect(result.current.selectedTableId).toBeNull();
    });

    test('deselect is idempotent when already null', () => {
        const {result} = renderHook(() => useSelection());

        act(() => {
            result.current.deselect();
        });
        expect(result.current.selectedTableId).toBeNull();
    });

    test('handleCanvasClick deselects when stage background is clicked (target === currentTarget)', () => {
        const {result} = renderHook(() => useSelection());

        act(() => {
            result.current.selectTable('table-1');
        });
        expect(result.current.selectedTableId).toBe('table-1');

        // Make them the same object — simulating click on the Stage itself
        const sharedTarget = new EventTarget();

        act(() => {
            result.current.handleCanvasClick({
                target: sharedTarget,
                currentTarget: sharedTarget,
            });
        });
        expect(result.current.selectedTableId).toBeNull();
    });

    test('handleCanvasClick does nothing when a child node is clicked (target !== currentTarget)', () => {
        const {result} = renderHook(() => useSelection());

        act(() => {
            result.current.selectTable('table-1');
        });
        expect(result.current.selectedTableId).toBe('table-1');

        const childEvent = {
            target: {nodeType: 'Shape'} as unknown as EventTarget,
            currentTarget: {} as EventTarget,
        };

        act(() => {
            result.current.handleCanvasClick(childEvent);
        });
        // Selection should remain unchanged
        expect(result.current.selectedTableId).toBe('table-1');
    });
});
