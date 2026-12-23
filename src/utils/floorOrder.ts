import type {DecorElement, StructureElement} from '@/types/firestore';
import {isAreaType} from '@/utils/floorAreas';

/** Reconcile the saved stack with older layouts, newly placed objects and removed tables. */
export function floorOrder(structures: StructureElement[], tableIds: Iterable<string>, saved: string[] = [], decor: DecorElement[] = []) {
    const newAreas = decor.filter(({type, id}) => isAreaType(type) && !saved.includes('decor:' + id))
        .map(({id}) => 'decor:' + id);
    const remaining = new Set([...structures].sort((a, b) => a.layer - b.layer).map(({id}) => 'structure:' + id));

    for (const id of tableIds) remaining.add('table:' + id);

    for (const {id} of decor) if (!newAreas.includes('decor:' + id)) remaining.add('decor:' + id);

    return [...newAreas, ...saved.filter((key) => remaining.delete(key)), ...remaining];
}

export function moveInStack(order: string[], key: string, destination: number) {
    const index = order.indexOf(key);

    if (index < 0 || destination === index || destination < 0 || destination >= order.length) return order;
    const next = [...order];
    next.splice(index, 1);
    next.splice(destination, 0, key);

    return next;
}

/** Portable files refer to tables by their index, never their Firestore ID. */
export function portableOrder(structures: StructureElement[], tables: {id: string; level?: 1 | 2}[], order?: string[], decor: DecorElement[] = [], level: 1 | 2 = 1) {
    if (!order?.length) return {};
    const keys = new Map(tables.map(({id}, i) => ['table:' + id, 'table:' + i]));

    return {objectOrder: floorOrder(structures, tables.filter((table) => (table.level ?? 1) === level).map(({id}) => id), order, decor).map((key) => keys.get(key) ?? key)};
}
