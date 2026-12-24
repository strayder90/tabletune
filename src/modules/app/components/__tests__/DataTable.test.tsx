import {fireEvent, render, screen, within} from '@testing-library/react';
import {describe, expect, test, vi} from 'vitest';

import DataTable from '@modules/app/components/DataTable';
import type {DataColumn} from '@modules/app/components/DataTable';

interface Row {
    id: string;
    name: string;
    count: number;
    note: string | null;
}

const rows: Row[] = [{id: 'a', name: 'Alice', count: 0, note: null}, {id: 'b', name: 'Bob', count: 3, note: 'Window'}];
const columns: DataColumn<Row>[] = [
    {label: 'Name', render: (row) => row.name},
    {label: 'Count', render: (row) => row.count},
    {label: 'Note', render: (row) => row.note},
];

describe('DataTable', () => {
    test('shows a dash for a missing value but keeps a zero', () => {
        render(<DataTable columns={columns} rows={rows} getRowKey={(row) => row.id} />);

        const cells = within(screen.getAllByRole('row')[1]).getAllByRole('cell').map((cell) => cell.textContent);
        expect(cells).toEqual(['Alice', '0', '—']);
    });

    test('hands the clicked row to the page', () => {
        const onRowClick = vi.fn();
        render(<DataTable columns={columns} rows={rows} getRowKey={(row) => row.id} onRowClick={onRowClick} />);

        fireEvent.click(screen.getByText('Bob'));

        expect(onRowClick).toHaveBeenCalledWith(rows[1]);
    });

    test('does not open the row when the click ends a text selection', () => {
        const onRowClick = vi.fn();
        render(<DataTable columns={columns} rows={rows} getRowKey={(row) => row.id} onRowClick={onRowClick} />);

        window.getSelection()?.selectAllChildren(screen.getByText('Bob'));
        fireEvent.click(screen.getByText('Bob'));
        expect(onRowClick).not.toHaveBeenCalled();

        window.getSelection()?.removeAllRanges();
        fireEvent.click(screen.getByText('Bob'));
        expect(onRowClick).toHaveBeenCalledTimes(1);
    });
});
