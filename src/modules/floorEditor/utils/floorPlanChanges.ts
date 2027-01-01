import {hashKey} from '@tanstack/react-query';

import type {FloorPlanChanges} from '@/services/floorPlanPersistence';
import type {CreateTableInput, FloorMap, Table, UpdateFloorMapInput, UpdateTableInput} from '@/types/firestore';
import {InvalidInputError, RefusedError} from '@/services/errors';

export interface FloorPlan {
    floor: FloorMap | null;
    tables: Table[];
}

const TABLE_FIELDS = ['label', 'shape', 'capacity', 'positionX', 'positionY', 'width', 'height', 'rotation', 'diameter'] as const;
const FLOOR_FIELDS = ['name', 'canvasWidth', 'canvasHeight', 'gridStep', 'backgroundColor', 'structureElements', 'decorElements',
    'objectOrder', 'objectGroups', 'lockedTableIds', 'secondLevel'] as const;

/** Key order inside an object does not matter. Element order in an array does. */
function same(a: unknown, b: unknown): boolean {
    return a === b || (a ?? null) === (b ?? null) || hashKey([a]) === hashKey([b]);
}

function changedFields<T extends object>(before: T, after: T, fields: readonly (keyof T)[]): Partial<T> {
    return Object.fromEntries(fields.filter((field) => !same(before[field], after[field]))
        .map((field) => [field, after[field] ?? null])) as Partial<T>;
}

function tableInput({venueId, floorMapId, level, label, capacity, shape, positionX, positionY, width, height, rotation, diameter}: Table): CreateTableInput {
    return {...(level ? {level} : {}), venueId, floorMapId, label: label.trim(), capacity, shape, positionX, positionY, width, height, rotation,
        diameter: diameter ?? null};
}

/** The smallest set of writes that turns one floor plan into another, however many steps led there. */
export function floorPlanChanges(before: FloorPlan, after: FloorPlan): FloorPlanChanges {
    const original = new Map(before.tables.map((table) => [table.id, table]));
    const kept = new Set(after.tables.map(({id}) => id));
    const changes: FloorPlanChanges = {creates: [], updates: [], removes: before.tables.flatMap(({id}) => kept.has(id) ? [] : [id])};

    for (const table of after.tables) {
        const source = original.get(table.id);

        if (!source) changes.creates.push({id: table.id, input: tableInput(table)});
        else if (source !== table) {
            const fields = changedFields(source, table, TABLE_FIELDS) as UpdateTableInput;

            if (fields.label !== undefined) fields.label = fields.label.trim();

            if (Object.keys(fields).length) changes.updates.push({id: table.id, changes: fields});
        }
    }

    if (before.floor && after.floor && before.floor !== after.floor) {
        const fields = changedFields(before.floor, after.floor, FLOOR_FIELDS) as UpdateFloorMapInput;

        if (Object.keys(fields).length) changes.floor = fields;
    }

    return changes;
}

/** Checks only new and renamed tables, so older duplicate labels do not block unrelated changes. */
export function assertTableLabels(tables: Table[], {creates, updates}: FloorPlanChanges): void {
    const counts = new Map<string, number>();
    const normalize = (label: string) => label.trim().toLowerCase();

    for (const {label} of tables) counts.set(normalize(label), (counts.get(normalize(label)) ?? 0) + 1);

    for (const label of [...creates.map(({input}) => input.label), ...updates.flatMap(({changes}) => changes.label ?? [])]) {
        if (!label.trim() || label.trim().length > 100) throw new InvalidInputError('Enter a table label of at most 100 characters.');

        if (counts.get(normalize(label))! > 1) throw new RefusedError('table/duplicate-name', `Another table on this floor map is already called ${label.trim()}.`);
    }
}
