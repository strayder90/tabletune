import type {FloorLevelLayout} from '@/types/firestore';
import {leaveGroups} from '@/utils/objectGroups';

export type LayoutObjects = Partial<Pick<FloorLevelLayout,
    'structureElements' | 'decorElements' | 'objectOrder' | 'objectGroups' | 'lockedTableIds'>>;

/** Returns the new ID, or `undefined` for a table that no longer exists. */
type ResolveTable = (_id: string) => string | undefined;

/**
 * Rewrites every table reference in a layout: layer order, zones, groups and locks.
 * References to missing tables are dropped.
 */
export function remapLayoutTables<T extends LayoutObjects>(layout: T, resolve: ResolveTable): T {
    const {objectOrder, decorElements, objectGroups, lockedTableIds} = layout;
    const mapIds = (ids: string[]) => ids.flatMap((id) => resolve(id) ?? []);
    const mapKeys = (keys: string[]) => keys.flatMap((key) => {
        if (!key.startsWith('table:')) return [key];
        const id = resolve(key.slice(6));

        return id ? ['table:' + id] : [];
    });

    return {
        ...layout,
        ...(objectOrder ? {objectOrder: mapKeys(objectOrder)} : {}),
        ...(objectGroups ? {objectGroups: leaveGroups(objectGroups.map((group) => ({...group, keys: mapKeys(group.keys)})), [])} : {}),
        ...(lockedTableIds ? {lockedTableIds: mapIds(lockedTableIds)} : {}),
        ...(decorElements ? {decorElements: decorElements.map((element) => element.zone
            ? {...element, zone: {...element.zone, tableIds: mapIds(element.zone.tableIds)}} : element)} : {}),
    };
}

/** Gives every wall, object and group a new ID and keeps the links between them, for a copy of a floor. */
export function withFreshIds<T extends LayoutObjects>(layout: T): T {
    const {structureElements, decorElements, objectOrder, objectGroups} = layout;
    const ids = new Map([
        ...(structureElements ?? []).map(({id}) => 'structure:' + id),
        ...(decorElements ?? []).map(({id}) => 'decor:' + id),
    ].map((key) => [key, crypto.randomUUID()] as const));
    const mapKeys = (keys: string[]) => keys.map((key) => ids.has(key) ? key.slice(0, key.indexOf(':') + 1) + ids.get(key) : key);

    return {
        ...layout,
        ...(structureElements ? {structureElements: structureElements.map((element) => ({
            ...element, id: ids.get('structure:' + element.id)!,
            ...(element.wallId ? {wallId: ids.get('structure:' + element.wallId) ?? element.wallId} : {}),
        }))} : {}),
        ...(decorElements ? {decorElements: decorElements.map((element) => ({...element, id: ids.get('decor:' + element.id)!}))} : {}),
        ...(objectOrder ? {objectOrder: mapKeys(objectOrder)} : {}),
        ...(objectGroups ? {objectGroups: objectGroups.map(({keys}) => ({id: crypto.randomUUID(), keys: mapKeys(keys)}))} : {}),
    };
}

/** Applies the same change to both floors of a map. */
export function onBothLevels<T extends LayoutObjects & {secondLevel?: FloorLevelLayout}>(
    map: T, change: <L extends LayoutObjects>(_layout: L) => L
): T {
    const {secondLevel} = map;

    return {...change(map), ...(secondLevel ? {secondLevel: change(secondLevel)} : {})};
}
