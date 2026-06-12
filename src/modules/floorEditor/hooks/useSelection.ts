import {useState, useCallback} from 'react';

export interface UseSelectionReturn {
    selectedTableId: string | null;
    // eslint-disable-next-line no-unused-vars
    selectTable: (tableId: string) => void;
    deselect: () => void;
    // eslint-disable-next-line no-unused-vars
    handleCanvasClick: (e: {target: EventTarget; currentTarget: EventTarget}) => void;
}

/**
 * Manages the table selection state for the floor editor canvas.
 *
 * - `selectTable(id)`: Sets the selected table ID. Toggles off if the same ID is passed again.
 * - `deselect()`: Clears the selection.
 * - `handleCanvasClick(e)`: Deselects when the stage background is clicked
 *   (target === currentTarget), otherwise does nothing (shapes handle their own clicks).
 */
export function useSelection(): UseSelectionReturn {
    const [selectedTableId, setSelectedTableId] = useState<string | null>(null);

    const selectTable = useCallback((tableId: string) => {
        setSelectedTableId((prev) => (prev === tableId ? null : tableId));
    }, []);

    const deselect = useCallback(() => {
        setSelectedTableId(null);
    }, []);

    const handleCanvasClick = useCallback(
        (e: {target: EventTarget; currentTarget: EventTarget}) => {
            if (e.target === e.currentTarget) {
                deselect();
            }
        },
        [deselect]
    );

    return {selectedTableId, selectTable, deselect, handleCanvasClick};
}
