import assert from 'node:assert/strict';
import {test} from 'node:test';

import {decide, findTests, planChecks} from '../check-changes.mjs';

const files = [
    'src/utils/a.ts', 'src/utils/__tests__/a.test.ts', 'src/utils/__tests__/b.test.ts', 'src/services/__tests__/a.emulator.test.ts',
    'e2e/login.spec.ts', 'docs/index.md', '.ai/rules/x.md',
];
const names = (changed) => planChecks(changed, files).map(({name}) => name);
const failed = {name: 'Types', passed: false, skipped: false, output: 'a.ts(1,1): error'};
const skipped = {name: 'Lint', passed: false, skipped: true, output: 'the app container is not running'};

test('a changed file brings its own tests, but none that need an emulator', () => {
    assert.deepEqual(findTests(['src/utils/a.ts'], files), ['src/utils/__tests__/a.test.ts']);
    assert.deepEqual(findTests(['src/utils/__tests__/b.test.ts'], files), ['src/utils/__tests__/b.test.ts']);
});

test('runs only what the changes can break', () => {
    assert.deepEqual(names(['src/utils/a.ts']), ['Types', 'Duplicated code', 'Dead code', 'Lint', 'Tests', 'Docs', 'AI setup']);
    assert.deepEqual(names(['e2e/login.spec.ts']), ['Types of the browser tests', 'Lint']);
    assert.deepEqual(names(['docs/index.md']), ['Docs']);
    assert.deepEqual(names(['public/logo.svg']), []);
});

test('a deleted file is still checked for what used it, but not opened', () => {
    assert.deepEqual(names(['src/utils/gone.ts']), ['Types', 'Duplicated code', 'Dead code', 'Docs', 'AI setup']);
});

test('sends the AI back once with the reason, and tells the person when it still fails', () => {
    const first = decide([failed], false);

    assert.equal(first.exitCode, 2);
    assert.match(first.message, /Types failed\na\.ts\(1,1\): error/);
    assert.deepEqual(decide([failed], true), {exitCode: 0, message: 'Still failing: Types. Run "npm run check:changes" to see why.'});
});

test('a check that could not run holds nobody up, but is never reported as passed', () => {
    const {exitCode, message} = decide([skipped], false);

    assert.equal(exitCode, 0);
    assert.match(message, /Not checked: Lint/);
    assert.deepEqual(decide([{name: 'Lint', passed: true}], false), {exitCode: 0});
});
