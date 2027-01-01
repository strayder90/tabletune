import {getContrastRatio, ThemeProvider} from '@mui/material/styles';
import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, test, vi} from 'vitest';

import type {Table} from '@/types/firestore';
import {TableLayoutPanel} from '@modules/floorEditor/components/TableLayoutPanel';
import {lightTheme, theme as darkTheme} from '@utils/mui/theme';

const table: Table = {id: 'a', venueId: 'v', floorMapId: 'f', label: 'T1', shape: 'rectangle', capacity: 4,
    positionX: 20, positionY: 20, width: 80, height: 40, rotation: 0, createdAt: '', updatedAt: ''};

describe('table layout controls', () => {
    test('opens on Row each time the layout section is expanded', () => {
        render(<TableLayoutPanel tables={[table]} selectedId='a' roomWidth={600} roomHeight={400} canCreate canUpdate
            onPreview={vi.fn()} onApply={vi.fn()}/>);
        const section = screen.getByRole('button', {name: 'Table layout'});

        fireEvent.click(section);
        expect(screen.getByRole('button', {name: 'Row'})).toHaveAttribute('aria-pressed', 'true');
        fireEvent.click(screen.getByRole('button', {name: 'Grid'}));
        fireEvent.click(section);
        fireEvent.click(section);
        expect(screen.getByRole('button', {name: 'Row'})).toHaveAttribute('aria-pressed', 'true');
    });

    test('keeps renumber selection when the searchable table list is collapsed', () => {
        const second = {...table, id: 'b', label: 'T2', positionX: 180};
        const preview = vi.fn();

        render(<TableLayoutPanel tables={[table, second]} selectedId='a' roomWidth={600} roomHeight={400} canCreate canUpdate
            onPreview={preview} onApply={vi.fn()}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Table layout'}));
        fireEvent.click(screen.getByRole('button', {name: 'Renumber'}));
        const section = screen.getByRole('button', {name: /^Select tables from list$/});

        expect(section).toHaveAttribute('aria-expanded', 'false');
        fireEvent.click(section);
        fireEvent.change(screen.getByLabelText('Search tables'), {target: {value: 'T2'}});
        fireEvent.click(screen.getByRole('checkbox', {name: 'T2'}));
        fireEvent.click(section);
        fireEvent.click(section);
        expect(screen.getByRole('checkbox', {name: 'T2'})).toBeChecked();
    });

    test('previews changes while editing and clears the preview on cancel', () => {
        const preview = vi.fn(), apply = vi.fn();

        render(<TableLayoutPanel tables={[table]} selectedId='a' roomWidth={600} roomHeight={400} canCreate canUpdate
            onPreview={preview} onApply={apply}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Table layout'}));
        expect(preview.mock.lastCall?.[0].highlightedIds).toHaveLength(2);
        fireEvent.change(screen.getByLabelText('Total tables'), {target: {value: '4'}});
        expect(preview.mock.lastCall?.[0].highlightedIds).toHaveLength(3);
        fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));
        expect(preview.mock.lastCall?.[0]).toBeNull();
        expect(apply).not.toHaveBeenCalled();
    });

    test('applies the grid as one operation', () => {
        const apply = vi.fn();

        render(<TableLayoutPanel tables={[table]} selectedId='a' roomWidth={600} roomHeight={400} canCreate canUpdate
            onPreview={vi.fn()} onApply={apply}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Table layout'}));
        fireEvent.click(screen.getByRole('button', {name: 'Grid'}));
        fireEvent.click(screen.getByRole('button', {name: 'Duplicate grid'}));
        expect(apply).toHaveBeenCalledOnce();
        expect(apply.mock.calls[0][0].creates).toHaveLength(3);
    });

    test('adds a column of tables below the source', () => {
        const apply = vi.fn();

        render(<TableLayoutPanel tables={[table]} selectedId='a' roomWidth={600} roomHeight={400} canCreate canUpdate
            onPreview={vi.fn()} onApply={apply}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Table layout'}));
        fireEvent.click(screen.getByRole('button', {name: 'Vertical'}));
        fireEvent.change(screen.getByLabelText('Spacing'), {target: {value: '10'}});
        fireEvent.click(screen.getByRole('button', {name: 'Duplicate row'}));
        expect(apply.mock.calls[0][0].creates.map(({positionX, positionY}: Table) => [positionX, positionY])).toEqual([[20, 70], [20, 120]]);
    });

    test('renumbers every table from the chosen prefix and number, top left first', () => {
        const apply = vi.fn();
        const tables = [{...table, id: 'low', positionY: 200, label: 'X'}, table, {...table, id: 'loose', label: 'Y', positionX: null, positionY: null}];

        render(<TableLayoutPanel tables={tables} selectedId={null} roomWidth={600} roomHeight={400} canCreate canUpdate onPreview={vi.fn()} onApply={apply}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Table layout'}));
        fireEvent.click(screen.getByRole('button', {name: 'Renumber'}));
        fireEvent.click(screen.getByRole('button', {name: 'All tables'}));
        fireEvent.change(screen.getByLabelText('Prefix'), {target: {value: 'B'}});
        fireEvent.change(screen.getByLabelText('Start'), {target: {value: '10'}});
        fireEvent.click(screen.getByRole('button', {name: 'Renumber tables'}));
        expect(apply.mock.calls[0][0].labels).toEqual([{id: 'a', label: 'B10'}, {id: 'low', label: 'B11'}, {id: 'loose', label: 'B12'}]);
    });

    test.each([
        ['no source table', null, '3'],
        ['less than one table', 'a', '0'],
        ['more tables than fit in the room', 'a', '50'],
    ])('explains why it cannot copy with %s', (_, selectedId, total) => {
        render(<TableLayoutPanel tables={[table]} selectedId={selectedId} roomWidth={600} roomHeight={400} canCreate canUpdate
            onPreview={vi.fn()} onApply={vi.fn()}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Table layout'}));
        fireEvent.change(screen.getByLabelText('Total tables'), {target: {value: total}});
        expect(screen.getByRole('button', {name: 'Duplicate row'})).toBeDisabled();
    });

    test('starts with renumbering for somebody who may not add tables', () => {
        render(<TableLayoutPanel tables={[table]} selectedId='a' roomWidth={600} roomHeight={400} canCreate={false} canUpdate
            onPreview={vi.fn()} onApply={vi.fn()}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Table layout'}));
        expect(screen.getByRole('button', {name: 'Renumber'})).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByRole('button', {name: 'Row'})).toBeDisabled();
    });

    test('renumbers the chosen table and those that are ticked, and not one that is unticked again', () => {
        const second = {...table, id: 'b', label: 'T2', positionX: 180};
        const apply = vi.fn();

        render(<TableLayoutPanel tables={[table, second]} selectedId='a' roomWidth={600} roomHeight={400} canCreate canUpdate
            onPreview={vi.fn()} onApply={apply}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Table layout'}));
        fireEvent.click(screen.getByRole('button', {name: 'Renumber'}));
        // A click on the choice that is active must not leave the panel without one.
        fireEvent.click(screen.getByRole('button', {name: 'Renumber'}));
        fireEvent.click(screen.getByRole('button', {name: 'Selected'}));
        fireEvent.click(screen.getByRole('button', {name: /^Select tables from list$/}));
        expect(screen.getByLabelText('T1')).toBeChecked();
        fireEvent.click(screen.getByLabelText('T2'));
        fireEvent.click(screen.getByLabelText('T1'));
        fireEvent.change(screen.getByLabelText('Start'), {target: {value: '7'}});
        fireEvent.click(screen.getByRole('button', {name: 'Renumber tables'}));
        expect(apply).toHaveBeenCalledExactlyOnceWith({creates: [], labels: [{id: 'b', label: expect.stringMatching(/7$/)}]});
    });

    test('says in both themes why a layout is not possible', () => {
        for (const theme of [lightTheme, darkTheme]) {
            const {unmount} = render(<ThemeProvider theme={theme}><TableLayoutPanel tables={[table]} selectedId={null} roomWidth={600} roomHeight={400}
                canCreate canUpdate onPreview={vi.fn()} onApply={vi.fn()}/></ThemeProvider>);

            fireEvent.click(screen.getByRole('button', {name: 'Table layout'}));
            const reason = screen.getByText('Select a positioned table on the canvas first.');

            expect(getContrastRatio(getComputedStyle(reason).color, theme.palette.background.paper)).toBeGreaterThanOrEqual(4.5);
            expect(screen.getByRole('button', {name: 'Duplicate row'})).toBeDisabled();
            unmount();
        }
    });

    test('pressing the chosen direction or scope again keeps it', () => {
        render(<TableLayoutPanel tables={[table]} selectedId='a' roomWidth={600} roomHeight={400} canCreate canUpdate onPreview={vi.fn()} onApply={vi.fn()}/>);
        const again = (name: string) => {
            fireEvent.click(screen.getByRole('button', {name}));
            expect(screen.getByRole('button', {name})).toHaveAttribute('aria-pressed', 'true');
        };

        fireEvent.click(screen.getByRole('button', {name: 'Table layout'}));
        again('Horizontal');
        again('Row');
        fireEvent.click(screen.getByRole('button', {name: 'Renumber'}));
        again('Selected');
    });

    test('renumbering starts with the table that is selected on the floor', () => {
        const panel = (selectedId: string | null) => <TableLayoutPanel tables={[table, {...table, id: 'b', label: 'T2', positionX: 180}]} selectedId={selectedId}
            roomWidth={600} roomHeight={400} canCreate canUpdate onPreview={vi.fn()} onApply={vi.fn()}/>;
        const {rerender} = render(panel(null));

        fireEvent.click(screen.getByRole('button', {name: 'Table layout'}));
        rerender(panel('b'));
        fireEvent.click(screen.getByRole('button', {name: 'Renumber'}));
        fireEvent.click(screen.getByRole('button', {name: /^Select tables from list$/}));
        expect(screen.getByRole('checkbox', {name: 'T2'})).toBeChecked();
        expect(screen.getByRole('checkbox', {name: 'T1'})).not.toBeChecked();
    });
});
