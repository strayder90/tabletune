import type {CreateTableInput, Table} from '@/types/firestore';
import {nextTableLabel} from '@modules/floorEditor/utils/editorGeometry';
import {getTableDimensions, LIBRARY_TABLE_TEMPLATES, tableFootprint} from '@modules/floorEditor/utils/tableUtils';

export type LayoutChanges = {creates: CreateTableInput[]; labels: {id: string; label: string}[]};
export type LayoutPreview = {tables: Table[]; highlightedIds: string[]};
type Plan = {changes: LayoutChanges; preview: LayoutPreview} | {error: string};
type Bounds = {x: number; y: number; width: number; height: number};

function footprint(table: Table): Bounds | null {
    if (typeof table.positionX !== 'number' || typeof table.positionY !== 'number' ||
        !LIBRARY_TABLE_TEMPLATES.some(({shape}) => shape === table.shape)) return null;
    const dimensions = getTableDimensions(table.shape, table.capacity, table.width, table.height, table.diameter);
    const box = tableFootprint({...dimensions, round: table.shape === 'round', rotation: table.rotation ?? 0});

    return {x: table.positionX + box.offsetX, y: table.positionY + box.offsetY, width: box.width, height: box.height};
}

function intersects(a: Bounds, b: Bounds) {
    return a.x < b.x + b.width - 1e-6 && a.x + a.width > b.x + 1e-6 &&
        a.y < b.y + b.height - 1e-6 && a.y + a.height > b.y + 1e-6;
}

/** Spacing is measured between the rotated table footprints. The original occupies the first cell. */
export function planTableCopies(tables: Table[], sourceId: string | null, rows: number, columns: number,
    gapX: number, gapY: number, roomWidth: number, roomHeight: number, allTables: Table[] = tables): Plan {
    const source = tables.find(({id}) => id === sourceId);
    const origin = source && footprint(source);

    if (!source || !origin) return {error: 'Select a positioned table on the canvas first.'};

    if (![rows, columns, gapX, gapY].every(Number.isFinite) || !Number.isInteger(rows) || !Number.isInteger(columns) ||
        rows < 1 || columns < 1 || gapX < 0 || gapY < 0 || rows * columns < 2) return {error: 'Enter valid dimensions and spacing.'};

    if (allTables.length + rows * columns - 1 > 200) return {error: 'A floor plan can contain at most 200 tables.'};
    const previewTables = [...tables];
    const creates: CreateTableInput[] = [];
    const highlightedIds: string[] = [];
    const occupied = tables.flatMap((table) => {
        const box = footprint(table);

        return box ? [box] : [];
    });

    for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
        if (!row && !column) continue;
        const dx = column * (origin.width + gapX), dy = row * (origin.height + gapY);
        const box = {...origin, x: origin.x + dx, y: origin.y + dy};

        if (box.x < -1e-6 || box.y < -1e-6 || box.x + box.width > roomWidth + 1e-6 || box.y + box.height > roomHeight + 1e-6)
            return {error: 'The layout extends beyond the floor boundary.'};

        if (occupied.some((other) => intersects(box, other))) return {error: 'The layout overlaps an existing table.'};
        const label = nextTableLabel([...allTables, ...creates], new Set());
        const input: CreateTableInput = {venueId: source.venueId, floorMapId: source.floorMapId, label, shape: source.shape,
            capacity: source.capacity, positionX: source.positionX! + dx, positionY: source.positionY! + dy,
            width: source.width, height: source.height, rotation: source.rotation, diameter: source.diameter ?? null};
        const id = `layout-preview-${row}-${column}`;

        creates.push(input);
        previewTables.push({...source, ...input, id, floorMapId: source.floorMapId});
        highlightedIds.push(id);
        occupied.push(box);
    }

    return {changes: {creates, labels: []}, preview: {tables: previewTables, highlightedIds}};
}

/** Sort by visual centre from top to bottom, then left to right, with an ID tie-breaker. */
export function planTableRenumber(tables: Table[], selected: string[], prefix: string, start: number, allTables: Table[] = tables): Plan {
    if (!Number.isSafeInteger(start) || start < 0 || prefix.trim().length > 90) return {error: 'Enter a valid prefix and starting number.'};
    const ids = new Set(selected);
    const ordered = tables.filter(({id}) => ids.has(id)).sort((a, b) => {
        const aa = footprint(a), bb = footprint(b);

        return (aa ? aa.y + aa.height / 2 : Infinity) - (bb ? bb.y + bb.height / 2 : Infinity) ||
            (aa ? aa.x + aa.width / 2 : Infinity) - (bb ? bb.x + bb.width / 2 : Infinity) || a.id.localeCompare(b.id);
    });

    if (!ordered.length) return {error: 'Select at least one table to renumber.'};
    const labels = ordered.map(({id}, index) => ({id, label: prefix.trim() + (start + index)}));
    const used = new Set(allTables.filter(({id}) => !ids.has(id)).map(({label}) => label.trim().toLowerCase()));

    for (const {label} of labels) {
        if (label.length > 100 || used.has(label.toLowerCase())) return {error: 'The new labels would duplicate another table label.'};
        used.add(label.toLowerCase());
    }
    const changed = labels.filter(({id, label}) => tables.find((table) => table.id === id)?.label !== label);
    const byId = new Map(labels.map(({id, label}) => [id, label]));

    return {changes: {creates: [], labels: changed}, preview: {tables: tables.map((table) => byId.has(table.id)
        ? {...table, label: byId.get(table.id)!} : table), highlightedIds: changed.map(({id}) => id)}};
}
