import {act, renderHook} from '@testing-library/react';
import {expect, test, vi} from 'vitest';

import type {Table} from '@/types/firestore';
import {useTableSearch} from '@modules/floorEditor/hooks/useTableSearch';

const table = (id: string, level: 1 | 2): Table => ({id, level, venueId: 'v', floorMapId: 'f', label: id, shape: 'square', capacity: 2, positionX: 10, positionY: 10,
    width: 40, height: 40, rotation: 0, createdAt: '', updatedAt: ''});

test.each([[1, 'Attic', 2], [2, 'Cellar', 1]] as const)('a search on floor %i goes to the other floor when %s is only there', (level, label, other) => {
    const onLevelChange = vi.fn();
    const fitToScreen = vi.fn();
    const {result} = renderHook(() => useTableSearch({tables: [table('Cellar', 1), table('Attic', 2)], bookings: [], guests: [], level, onLevelChange, fitToScreen}));

    act(() => result.current.search('nowhere'));
    expect(fitToScreen).not.toHaveBeenCalled();
    act(() => result.current.search(label));
    expect(onLevelChange).toHaveBeenCalledExactlyOnceWith(other);
    expect(fitToScreen).toHaveBeenCalledOnce();
    expect(result.current.foundTableIds).toEqual([label]);
});
