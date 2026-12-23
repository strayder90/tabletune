import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import type {Table} from '@/types/firestore';
import {TableLayoutPanel} from '@modules/floorEditor/components/TableLayoutPanel';

const table: Table = {id: 'a', venueId: 'v', floorMapId: 'f', label: 'T1', shape: 'rectangle', capacity: 4,
    positionX: 20, positionY: 20, width: 80, height: 40, rotation: 0, createdAt: '', updatedAt: ''};

describe('table layout controls', () => {
    it('opens on Row each time the layout section is expanded', () => {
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

    it('keeps renumber selection when the searchable table list is collapsed', () => {
        const second = {...table, id: 'b', label: 'T2', positionX: 180};
        const preview = vi.fn();

        render(<TableLayoutPanel tables={[table, second]} selectedId='a' roomWidth={600} roomHeight={400} canCreate canUpdate
            onPreview={preview} onApply={vi.fn()}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Table layout'}));
        fireEvent.click(screen.getByRole('button', {name: 'Renumber'}));
        const section = screen.getByRole('button', {name: 'Select tables from list'});

        expect(section).toHaveAttribute('aria-expanded', 'false');
        fireEvent.click(section);
        fireEvent.change(screen.getByLabelText('Search tables'), {target: {value: 'T2'}});
        fireEvent.click(screen.getByRole('checkbox', {name: 'T2'}));
        fireEvent.click(section);
        fireEvent.click(section);
        expect(screen.getByRole('checkbox', {name: 'T2'})).toBeChecked();
    });

    it('previews changes while editing and clears the preview on cancel', () => {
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

    it('applies the grid as one operation', () => {
        const apply = vi.fn();

        render(<TableLayoutPanel tables={[table]} selectedId='a' roomWidth={600} roomHeight={400} canCreate canUpdate
            onPreview={vi.fn()} onApply={apply}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Table layout'}));
        fireEvent.click(screen.getByRole('button', {name: 'Grid'}));
        fireEvent.click(screen.getByRole('button', {name: 'Duplicate grid'}));
        expect(apply).toHaveBeenCalledOnce();
        expect(apply.mock.calls[0][0].creates).toHaveLength(3);
    });
});
