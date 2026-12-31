/** Run on the host after a fresh Vitest coverage run. Include staged, unstaged and new application files. */
import {execFileSync} from 'node:child_process';
import {existsSync, readFileSync, statSync} from 'node:fs';
import {relative} from 'node:path';

import {isCoveredSource, measureChangedCoverage, passesChangedCoverage} from '../ci/changed-coverage.mjs';
import {readChangedLines} from '../ci/changed-lines.mjs';

const changed = readChangedLines('HEAD', true);
const untracked = execFileSync('git', ['ls-files', '-z', '--others', '--exclude-standard', '--', 'src'], {encoding: 'utf8'});

for (const file of untracked.split('\0').filter(isCoveredSource)) {
    const lines = readFileSync(file, 'utf8').split('\n');

    changed.set(file, new Set(lines.map((_, index) => index + 1)));
}

const sources = [...changed].filter(([file, lines]) => isCoveredSource(file) && lines.size);
const path = 'coverage/coverage-final.json';

if (!sources.length) {
    console.log('No new or edited application source lines.');
} else if (!existsSync(path) || sources.some(([file]) => statSync(file).mtimeMs > statSync(path).mtimeMs)) {
    console.error('Missing or outdated coverage. Run npm run test:coverage -- --run first.');
    process.exitCode = 1;
} else {
    const coverage = Object.fromEntries(Object.entries(JSON.parse(readFileSync(path, 'utf8'))).map(([name, data]) => [
        name.startsWith('/usr/src/app/') ? name.slice('/usr/src/app/'.length) : relative(process.cwd(), name).replaceAll('\\', '/'), data,
    ]));
    const result = measureChangedCoverage(changed, coverage);

    for (const file of result.missing) console.error(`${file} has no coverage record`);
    for (const {file, total, missed} of result.files) {
        console.log(`${file} covered ${total - missed.length}/${total} changed lines. Missed lines: ${missed.join(', ') || 'none'}`);
    }
    if (!result.files.length && !result.missing.length) console.log('No changed executable lines.');
    if (!passesChangedCoverage(result)) {
        console.error('Each file requires more than 90% changed-line coverage.');
        process.exitCode = 1;
    }
}
