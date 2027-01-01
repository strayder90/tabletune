import {ChangedMeanwhileError} from '@/services/errors';

type Fields = Readonly<Record<string, unknown>>;

/** These say one thing together: a new start also moves the end, and a name has two parts. */
const TOGETHER = [['serviceDate', 'startsAt', 'endsAt', 'date', 'time'], ['firstName', 'lastName']];

const groupOf = (key: string): readonly string[] => TOGETHER.find((keys) => keys.includes(key)) ?? [key];

/** A missing field, an empty one and `null` all mean that there is nothing. */
function isSame(one: unknown, other: unknown): boolean {
    if (typeof one === 'object' && one && typeof other === 'object' && other) {
        const keys = Object.keys({...one, ...other});

        return keys.every((key) => isSame((one as Fields)[key], (other as Fields)[key]));
    }

    return (one || null) === (other || null);
}

/**
 * What to write of a form, so that it does not undo what a colleague saved while it was open. `seen` is the record as the form showed
 * it, `stored` as it is now. Fields nobody changed in the form are left out. Did both change the same one, nothing is written and the
 * error holds what the colleague entered: whoever saves again after seeing that decides knowingly.
 *
 * `stored` can be given in several versions that count as the same. Fields in `claimed` count as changed in the form.
 */
export function ownChanges<T extends object>(changes: T, seen: object, stored: readonly object[], claimed: readonly string[] = []): T {
    const mine = changes as Fields;
    const shown = seen as Fields;
    const versions = stored as readonly Fields[];
    const own = Object.keys(mine).filter((key) => claimed.includes(key) ||
        groupOf(key).some((name) => name in mine && !isSame(mine[name], shown[name])));
    const current: Record<string, unknown> = {};

    for (const key of own) {
        const group = groupOf(key);
        const isChangedByColleague = group.some((name) => versions.every((version) => !isSame(version[name], shown[name])));
        const isWhatColleagueEntered = group.every((name) => !(name in mine) || isSame(mine[name], versions[0]![name]));

        if (isChangedByColleague && !isWhatColleagueEntered) {
            for (const name of group) current[name] = versions[0]![name];
        }
    }

    if (Object.keys(current).length) throw new ChangedMeanwhileError(current);

    return Object.fromEntries(own.map((key) => [key, mine[key]])) as T;
}
