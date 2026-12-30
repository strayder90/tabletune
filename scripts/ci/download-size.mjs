#!/usr/bin/env node
/**
 * Fails when a change makes customers download clearly more JavaScript, and says by how much it changed.
 *
 * Compares a build with download-size.json, which holds the sizes everybody agreed to. When more is really wanted, raise them there
 * in the same pull request, so that whoever reviews it sees the decision.
 * Usage: npm run build -- --manifest && node scripts/ci/download-size.mjs
 */
import {appendFileSync, readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

import {measureDownload} from '../../performance/download.ts';
import {budgets} from '../../performance/metrics.ts';

/** Less than this comes from new versions of libraries and from the machine that builds. */
const ROOM = {initialKiB: 8, totalKiB: 20};
const LABELS = {initialKiB: 'To start the app', totalKiB: 'The whole app'};

export function compareSizes(now, agreed) {
    const rows = Object.keys(LABELS).map((key) => {
        const change = now[key] - agreed[key];
        // The whole app is over its limit already. That must not hide that it grows further.
        const isOverLimit = now[key] > budgets[key] && agreed[key] <= budgets[key];

        return {label: LABELS[key], now: now[key], agreed: agreed[key], change, limit: budgets[key], isTooMuch: change > ROOM[key] || isOverLimit};
    });

    return {passed: rows.every(({isTooMuch}) => !isTooMuch), rows};
}

export function describeSizes({passed, rows}) {
    const signed = (value) => `${value >= 0 ? '+' : '−'}${Math.abs(Math.round(value))}`;

    return [
        '### Download size', '', '| Compressed JavaScript | Now | Agreed | Change | Limit |', '|---|---|---|---|---|',
        ...rows.map(({label, now, agreed, change, limit, isTooMuch}) =>
            `| ${label} | ${Math.round(now)} KiB | ${agreed} KiB | ${isTooMuch ? '❌ ' : ''}${signed(change)} | ${limit} KiB |`), '',
        ...(passed ? [] : ['Load the new code only when it is needed. If everybody should download it, raise the size in `scripts/ci/download-size.json`.', '']),
    ].join('\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
    const result = compareSizes(measureDownload('dist'), JSON.parse(readFileSync(new URL('./download-size.json', import.meta.url), 'utf8')));
    const text = describeSizes(result);

    console.log(text);
    // The quality report shows it on the pull request.
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `size<<END_OF_SIZE\n${text}\nEND_OF_SIZE\n`);

    if (!result.passed) {
        console.log('::error title=Bigger download::Customers would download clearly more JavaScript, see the table');
        process.exitCode = 1;
    }
}
