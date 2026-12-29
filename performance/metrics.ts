/** The agreed limits: milliseconds, KiB for downloads, and the unit-free layout shift. A missed limit is fixed or reported, never raised. */
export const budgets = {
    operation: 500, cached: 200, tab: 150, modal: 100, dropdown: 100, search: 100, feedback: 50, input: 50, inp: 200, frame: 16.7, cls: 0.1,
    initialKiB: 400, totalKiB: 850, chunkKiB: 500,
};

export type Metric = keyof typeof budgets;
export interface Sample {
    name: string;
    /** The part of the run that measured it. */
    part?: string;
    metric: Metric;
    value?: number;
    error?: 'timeout' | 'failure';
    reason?: string;
    diagnostics?: Record<string, number>;
}
type Summary = ReturnType<typeof summarize>[number];

const isTime = (metric: Metric) => metric !== 'cls' && !metric.endsWith('KiB');

export function summarize(samples: Sample[]) {
    if (!samples.length) throw new Error('Empty benchmark');

    return Object.values(Object.groupBy(samples, ({name}) => name)).map((group) => {
        const rows = group!;
        const {name, metric} = rows[0]!;
        const limit = budgets[metric];

        if (!limit || rows.some((row) => row.metric !== metric)) throw new Error('Invalid budget for ' + name);
        const values = rows.flatMap(({error, value}) => error ? [] : [value!]).sort((a, b) => a - b);

        if (values.some((value) => !Number.isFinite(value) || value < 0)) throw new Error('Invalid measurement for ' + name);
        // With fewer samples than this, a percentile would only repeat the slowest one under a better name.
        const percentile = (share: number): number | null => values.length * (1 - share) >= 1 - 1e-9 ? values[Math.ceil(values.length * share - 1e-9) - 1]! : null;
        const [fastest = null] = values;
        const violations = values.filter((value) => value >= limit).length;
        const errors = rows.length - values.length;

        return {
            name, metric, limit, count: rows.length, p50: percentile(0.5) ?? fastest, p75: percentile(0.75), p95: percentile(0.95), p99: percentile(0.99),
            max: values.at(-1) ?? null, violations, errors, timeouts: rows.filter(({error}) => error === 'timeout').length,
            over500: isTime(metric) ? values.filter((value) => value >= 500).length : null, passed: !violations && !errors,
        };
    });
}

/** The middle value of everything the app did meanwhile. */
export function diagnose(samples: Sample[]): Record<string, Record<string, number>> {
    const measured = Object.groupBy(samples.filter(({diagnostics}) => diagnostics), ({name}) => name);

    return Object.fromEntries(Object.entries(measured).map(([name, rows]) => [name, Object.fromEntries(Object.keys(rows![0]!.diagnostics!).map((key) => {
        const values = rows!.map(({diagnostics}) => diagnostics![key]!).sort((a, b) => a - b);

        return [key, values[Math.floor((values.length - 1) / 2)]!];
    }))]));
}

export interface Baseline {
    run: string | null;
    commit?: string;
    rows: Record<string, Pick<Summary, 'metric' | 'count' | 'p50' | 'p95' | 'max' | 'passed'>>;
}

/** Two runs of the same code differ by a few frames, so only a clear difference of the middle value counts as slower. */
export function compare({metric, p50}: Summary, before: Baseline['rows'][string] | undefined) {
    if (!before || before.p50 === null || p50 === null) return {before: null, change: null, isSlower: p50 === null && before !== undefined && before.p50 !== null};
    const change = before.p50 === 0 ? 0 : p50 / before.p50 - 1;
    const leeway = metric === 'cls' ? 0.01 : metric === 'frame' ? 2 : isTime(metric) ? 35 : 1;

    return {before: before.p50, change, isSlower: change > (isTime(metric) ? 0.2 : 0.01) && p50 - before.p50 > leeway};
}
