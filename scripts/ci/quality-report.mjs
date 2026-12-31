#!/usr/bin/env node
/**
 * The workflow and pull request report requires over 90% changed-line coverage in each affected source file.
 *
 * Reads coverage/coverage-summary.json and coverage/coverage-final.json (`npm run test:ci:merge`).
 * Env: BASE_SHA, the commit to compare with; CHECKS, the `needs` context of the workflow as JSON.
 * Usage: node scripts/ci/quality-report.mjs [report file]
 */
import {execFileSync} from 'node:child_process';
import {appendFileSync, existsSync, readFileSync, writeFileSync} from 'node:fs';
import {relative} from 'node:path';

import {findBase, readChangedLines, toAnnotation, toRanges} from './changed-lines.mjs';
import {measureChangedCoverage, passesChangedCoverage} from './changed-coverage.mjs';

const MAX_FILES_LISTED = 20;

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const formatPercent = (value) => `${value.toFixed(1)}%`;
const formatRange = ([start, end]) => (start === end ? `${start}` : `${start}-${end}`);

function describeChecks(checks) {
    const icons = {success: '✅', failure: '❌', skipped: '⏭️', cancelled: '⏹️'};
    const rows = Object.entries(checks).map(([name, {result}]) => `| ${name} | ${icons[result] ?? ''} ${result} |`);

    return rows.length ? ['### Checks', '', '| Check | Result |', '|---|---|', ...rows, ''] : [];
}

function describeCoverage({total}) {
    const row = (name, {pct, covered, total: count}) => `| ${name} | ${formatPercent(pct)} | ${covered} / ${count} |`;

    return [
        '### Coverage of the whole app', '', '| | Tested | |', '|---|---|---|',
        row('Lines', total.lines), row('Branches', total.branches),
        row('Functions', total.functions), row('Statements', total.statements), '',
    ];
}

function describeChangedCoverage(result, passed) {
    const header = ['### Changed code', '', 'Each file requires more than 90% of its changed executable lines covered.', '',
        ...result.missing.map((file) => `❌ Missing coverage for \`${file}\``)];
    if (result.total === 0) return [...header, result.missing.length ? 'Coverage incomplete.' : 'No executable lines changed.', ''];
    const worst = result.files.filter(({missed}) => missed.length > 0).sort((a, b) => b.missed.length - a.missed.length);
    const rows = worst.slice(0, MAX_FILES_LISTED).map(({file, total, missed}) =>
        `| \`${file}\` | ${formatPercent((100 * (total - missed.length)) / total)} | ${toRanges(missed).map(formatRange).join(', ')} |`);

    return [
        ...header,
        `${passed ? '✅' : '❌'} Tests ran **${formatPercent(result.percent)}** of measured changed lines (${result.covered} of ${result.total}).`, '',
        ...(rows.length ? ['| File | Tested | Lines without a test |', '|---|---|---|', ...rows, ''] : []),
        ...(worst.length > MAX_FILES_LISTED ? [`And ${worst.length - MAX_FILES_LISTED} more files.`, ''] : []),
    ];
}

function describeDuplication() {
    const output = execFileSync('./node_modules/.bin/fallow', ['dupes', '--format', 'json', '--quiet'], {encoding: 'utf8', maxBuffer: 64 * 1024 * 1024});
    const {stats} = JSON.parse(output);

    return ['### Duplication', '', `${formatPercent(stats.duplication_percentage)} of the code is duplicated (${stats.duplicated_lines} lines).`, ''];
}

const checks = JSON.parse(process.env.CHECKS || '{}');
// The build job measures it and passes the finished table on.
const report = ['## Quality report', '', ...describeChecks(checks), ...(checks.build?.outputs?.size ? [checks.build.outputs.size] : [])];
let passed = true;

if (existsSync('coverage/coverage-final.json')) {
    const base = findBase();

    if (base) {
        const coverage = Object.fromEntries(Object.entries(readJson('coverage/coverage-final.json'))
            .map(([path, file]) => [relative(process.cwd(), path), file]));
        const result = measureChangedCoverage(readChangedLines(base), coverage);

        passed = passesChangedCoverage(result);
        report.push(...describeChangedCoverage(result, passed));

        for (const {file, missed} of result.files) {
            for (const [line, endLine] of toRanges(missed)) {
                console.log(toAnnotation({file, line, endLine, title: 'No test runs this', message: 'Add a test for the behaviour these lines implement.'}));
            }
        }
    } else {
        report.push('### Changed code', '', 'Not measured: this run has no earlier commit to compare with.', '');
    }
    report.push(...describeCoverage(readJson('coverage/coverage-summary.json')));
} else {
    passed = false;
    report.push('### Coverage', '', 'Not measured, because the tests did not finish.', '');
}
report.push(...describeDuplication());

const text = report.join('\n');

if (process.argv[2]) writeFileSync(process.argv[2], text);

if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
else console.log(text);

if (!passed) {
    console.error('Coverage missing or at most 90% of changed executable lines in a file. See the quality report.');
    process.exitCode = 1;
}
