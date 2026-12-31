import {existsSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {cpus, loadavg} from 'node:os';

import {budgets, compare, diagnose, summarize, type Baseline, type Sample} from './metrics.ts';

/** Writes report.md and report.json of a run. With --save, its numbers become the ones that later runs are compared with. */
const [wanted, ...options] = process.argv.slice(2).toSorted((a, b) => Number(a.startsWith('--')) - Number(b.startsWith('--')));
const run = wanted && !wanted.startsWith('--') ? wanted : readdirSync('.performance').toSorted().at(-1)!;
const isSaving = [wanted, ...options].includes('--save');
const dir = `.performance/${run}/`;
const BASELINE = 'performance/baseline.json';
const repeated = (process.env.PERF_REPEATED ?? '').split(' ').filter(Boolean);
const isFresh = !existsSync(dir + 'report.json') || repeated.length > 0;

function build() {
    const samples: Sample[] = existsSync(dir + 'samples.jsonl') ? readFileSync(dir + 'samples.jsonl', 'utf8').trim().split('\n').map((line) => JSON.parse(line)) : [];
    const broken = (process.env.PERF_BROKEN ?? '').split(' ').filter(Boolean);
    const baseline: Baseline = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, 'utf8')) : {run: null, rows: {}};
    const work = diagnose(samples);

    return {
        run, mode: process.env.PERF_MODE ?? 'unknown', commit: process.env.PERF_COMMIT ?? 'unknown', fixtures: process.env.PERF_FIXTURE_PROFILE || 'legacy', node: process.version, cpu: `${cpus().length} × ${cpus()[0]?.model}`,
        loadAfter: loadavg()[0], broken, repeated, budgets, comparedWith: baseline.run,
        steps: existsSync(dir + 'steps.jsonl') ? readFileSync(dir + 'steps.jsonl', 'utf8').trim().split('\n').map((line): Record<string, number> => JSON.parse(line)) : [],
        rows: summarize(samples).map((row) => ({...row, ...compare(row, baseline.rows[row.name]), work: work[row.name] ?? {}})),
        reasons: [...new Set(samples.filter(({error}) => error).map(({name, reason}) => `${name}: ${reason ?? 'unknown'}`))],
    };
}

/** What a growing number of people did and broke, from workday.load.ts. Times are in the rows, these are counts. */
const STEPS: Record<string, string> = {people: 'People', organizations: 'Organizations', lists: 'Open lists', notLoggedIn: 'Not logged in', brokenLists: 'Broken lists', changes: 'Changes',
    savedPerSecond: 'Saved per second', failed: 'Failed or not seen', retries: 'Tried again', lost: 'Lost', late: 'Answered too late, but saved', twice: 'Saved twice', outdatedScreens: 'Outdated screens',
    notBackOnline: 'Not back online', seenByStrangers: 'Seen by strangers', documentsOnOpening: 'Documents on opening', documentsWhileWorking: 'Documents while working',
    memoryMiB: 'Memory MiB', freeMiB: 'Free MiB', processorPercent: 'Processor %'};

type Report = ReturnType<typeof build>;
type Row = Report['rows'][number];

const report: Report = isFresh ? build() : JSON.parse(readFileSync(dir + 'report.json', 'utf8'));
const number = (value: number | null | undefined) => value === null || value === undefined ? '—' : String(value >= 100 ? Math.round(value) : Number(value.toFixed(2)));
const groupOf = ({name}: Row) => /^([^:]+(?=: )|(?:desktop|mobile|database|two browsers) \w+)/.exec(name)?.[1] ?? 'Download size';
/** What the overview shows of the work; report.json has everything. */
const MEASURES: Record<string, string> = {docs: 'Documents read', liveDocs: 'Documents from listeners', reads: 'Reads', listeners: 'Listeners', attempts: 'Attempts',
    renderMs: 'React ms', longestTask: 'Longest task ms', blockingMs: 'Blocking ms', nodes: 'Elements', heapMiB: 'Memory MiB', requests: 'Requests',
    transferredKiB: 'Downloaded KiB', slowest: 'Slowest frame ms', dropped: 'Dropped frames', files: 'Files', gzipKiB: 'Compressed KiB'};
const table = (head: string[], lines: string[][]) => [head, head.map(() => '---'), ...lines].map((cells) => `| ${cells.join(' | ')} |`);

function describe(name: string, rows: Row[]): string[] {
    const label = (row: Row) => row.name.replace(name, '').replace(/^[: ]+/, '');
    const measures = Object.keys(MEASURES).filter((measure) => rows.some(({work}) => measure in work));

    // Layout shifts are rarely the news.
    rows = [...rows.filter(({metric}) => metric !== 'cls'), ...rows.filter(({metric}) => metric === 'cls')];

    return [
        '', `## ${name}`, '',
        ...table(['What', 'Limit', 'Samples', 'p50', 'p75', 'p95', 'p99', 'Max', 'Over limit', '≥ 500 ms', 'Errors', 'Timeouts', 'Result', 'Baseline p50', 'Change'], rows.map((row) => [
            label(row), number(row.limit), ...[row.count, row.p50, row.p75, row.p95, row.p99, row.max, row.violations, row.over500, row.errors, row.timeouts].map(number),
            row.passed ? 'PASS' : 'FAILED', number(row.before), row.change === null ? '—' : `${row.change > 0 ? '+' : ''}${Math.round(row.change * 100)}%${row.isSlower ? ' SLOWER' : ''}`,
        ])),
        ...(measures.length ? ['', ...table(['Work done, middle value', ...measures.map((measure) => MEASURES[measure]!)], rows.filter(({work}) => Object.keys(work).length)
            .map((row) => [label(row), ...measures.map((measure) => number(row.work[measure]))]))] : []),
    ];
}

const missed = report.rows.filter(({passed}) => !passed);
const slower = report.rows.filter(({isSlower}) => isSlower);
const text = [
    `# TableTune speed report: ${report.mode}, ${report.run}`, '',
    `- ${report.rows.length - missed.length} of ${report.rows.length} measurements kept their limit in every sample, ${missed.length} did not.`,
    `- ${report.comparedWith ? `${slower.length} got clearly slower than the baseline ${report.comparedWith}.` : 'There is no baseline to compare with yet.'}`,
    `- ${report.broken.length ? `INCOMPLETE. These parts broke off: ${report.broken.join(', ')}.` : 'Every part ran to its end.'}`,
    ...(report.repeated?.length ? [`- These parts were measured again later, because they broke off or were wrong at first: ${report.repeated.join(', ')}.`] : []),
    `- App version ${report.commit}. ${report.mode === 'cloud' ? 'A test project in the cloud, seen from' : 'Local emulators on'} ${report.cpu}, Node ${report.node}. Milliseconds unless noted. Not a measurement of production.`,
    ...(report.fixtures === 'realistic' ? ['- Measured with the realistic data. The baseline has the older data, so the last two columns compare two kinds of data and say nothing about the app.'] : []),
    '- A dash means too few samples for that percentile, or nothing to compare with. 10,000 people at work at the same time: NOT YET VERIFIED.',
    ...(report.steps?.length ? ['', '## People at work', '', ...table(['What', ...report.steps.map(({people, withLists}) => `${people} ${withLists ? 'with open lists' : 'who only save'}`)],
        Object.entries(STEPS).slice(1).map(([key, label]) => [label, ...report.steps.map((step) => number(step[key]))]))] : []),
    ...Object.entries(Object.groupBy(report.rows, groupOf)).flatMap(([name, rows]) => describe(name, rows!)),
    ...(report.reasons.length ? ['', '## Errors and timeouts', '', ...report.reasons.map((reason) => `- \`${reason.replaceAll('`', '\'').replaceAll(/\s+/g, ' ')}\``)] : []),
].join('\n') + '\n';

if (isFresh) {
    writeFileSync(dir + 'report.json', JSON.stringify(report, null, 1));
    writeFileSync(dir + 'report.md', text);
}
if (isSaving) {
    if (report.broken.length) throw new Error('An incomplete run cannot become the baseline');
    if (report.fixtures === 'realistic') throw new Error('The baseline is made of the older data');
    const rows = Object.fromEntries(report.rows.map(({name, metric, count, p50, p95, max, passed}) => [name, {metric, count, p50, p95, max, passed}]));

    writeFileSync(BASELINE, JSON.stringify({run: report.run, commit: report.commit, rows} satisfies Baseline, null, 1) + '\n');
    writeFileSync('performance/baseline.md', text);
}
process.stdout.write(`${text}\n${dir}report.md\n`);
// Only `verify` is a gate. It stays red until every limit is kept; the other commands measure.
if (isFresh && (report.broken.length || (report.mode === 'verify' && (missed.length || slower.length)))) process.exitCode = 1;
