/**
 * Gives a list item back as the same object while nothing about it changes, so that a memoized row or card is not drawn again.
 * `inputs` is everything that the item shows and that does not stand on its source: every other change makes a new source.
 */
export function createRowCache<Source extends object, Row>() {
    const known = new WeakMap<Source, {key: string; row: Row}>();

    return (source: Source, inputs: readonly unknown[], build: () => Row): Row => {
        const key = JSON.stringify(inputs);
        const last = known.get(source);

        if (last?.key === key) return last.row;

        const row = build();
        known.set(source, {key, row});

        return row;
    };
}
