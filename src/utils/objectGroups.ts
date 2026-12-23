import type {ObjectGroup} from '@/types/firestore';

/** Every object that moves and is selected together with the given ones. */
export function expandGroups<K extends string>(keys: K[], groups: ObjectGroup[] = []): K[] {
    const expanded = new Set<string>(keys);

    for (const group of groups) {
        if (group.keys.some((key) => keys.includes(key as K))) for (const key of group.keys) expanded.add(key);
    }

    return [...expanded] as K[];
}

/** Removes objects from their groups. A group of one is no longer a group. */
export function leaveGroups(groups: ObjectGroup[] = [], keys: string[]): ObjectGroup[] {
    const leaving = new Set(keys);

    return groups.map((group) => ({...group, keys: group.keys.filter((key) => !leaving.has(key))}))
        .filter((group) => group.keys.length > 1);
}

/** An object belongs to one group at most, so grouping takes it out of its previous one. */
export function joinGroup(groups: ObjectGroup[] = [], keys: string[], id: string): ObjectGroup[] {
    return keys.length < 2 ? groups : [...leaveGroups(groups, keys), {id, keys}];
}

export function dissolveGroups(groups: ObjectGroup[] = [], keys: string[]): ObjectGroup[] {
    return groups.filter((group) => !group.keys.some((key) => keys.includes(key)));
}

/** Rewrites table references, for example when a draft or imported table receives its stored ID. */
export function remapTableKeys(groups: ObjectGroup[], resolve: (id: string) => string): ObjectGroup[] {
    return groups.map((group) => ({...group, keys: group.keys.map((key) =>
        key.startsWith('table:') ? 'table:' + resolve(key.slice(6)) : key)}));
}
