import {expect, test} from 'vitest';

import {compare, diagnose, summarize, type Sample} from './metrics';

const samples = (values: number[], metric: Sample['metric'] = 'operation'): Sample[] => values.map((value) => ({name: 'read', metric, value}));

test('a single slow outlier fails even with a passing p99', () => {
    const values = Array.from({length: 100}, (_, i) => i || 500);

    expect(summarize(samples(values))[0]).toMatchObject({p50: 50, p75: 75, p95: 95, p99: 99, max: 500, violations: 1, over500: 1, passed: false});
});

test('a percentile that the number of samples cannot support stays empty', () => {
    expect(summarize(samples([1, 2, 3]))[0]).toMatchObject({p50: 2, p75: null, p95: null, p99: null, max: 3});
    expect(summarize(samples([1, 2, 3, 4]))[0]).toMatchObject({p75: 3, p95: null});
    expect(summarize(samples(Array.from({length: 20}, (_, i) => i)))[0]).toMatchObject({p95: 18, p99: null, max: 19});
});

test('timeouts stay visible and failed requests never become fast responses', () => {
    expect(summarize([{name: 'save', metric: 'operation', error: 'timeout'}])[0]).toMatchObject({p50: null, max: null, errors: 1, timeouts: 1, passed: false});
    expect(summarize([...samples([20, 30]), {name: 'read', metric: 'operation', error: 'failure'}])[0]).toMatchObject({count: 3, p50: 20, errors: 1, timeouts: 0, passed: false});
});

test('every kind has its own limit, and missing or mixed data is refused', () => {
    expect(summarize(samples([100, 99], 'modal'))[0]).toMatchObject({violations: 1, over500: 0, passed: false});
    expect(summarize(samples([99], 'modal'))[0]!.passed).toBe(true);
    expect(summarize(samples([600], 'initialKiB'))[0]).toMatchObject({over500: null, passed: false});
    expect(() => summarize([])).toThrow();
    expect(() => summarize(samples([NaN]))).toThrow();
    expect(() => summarize([...samples([1]), ...samples([1], 'cls')])).toThrow();
});

test('only a clear difference counts as slower than the baseline', () => {
    const [now] = summarize(samples([300]));
    const before = (p50: number | null) => ({metric: 'operation' as const, count: 1, p50, p95: null, max: p50, passed: true});

    expect(compare(now!, before(200))).toMatchObject({before: 200, change: 0.5, isSlower: true});
    expect(compare(now!, before(270)).isSlower).toBe(false);
    expect(compare(now!, undefined)).toEqual({before: null, change: null, isSlower: false});
    // What worked before and only fails now is worse than slow.
    expect(compare(summarize([{name: 'read', metric: 'operation', error: 'timeout'}])[0]!, before(200)).isSlower).toBe(true);
});

test('the work of a page is the middle of its samples', () => {
    const rows = [3, 1, 2].map((docs): Sample => ({name: 'read', metric: 'operation', value: 1, diagnostics: {docs}}));

    expect(diagnose([...rows, {name: 'read', metric: 'operation', error: 'failure'}])).toEqual({read: {docs: 2}});
});
