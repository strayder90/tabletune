import assert from 'node:assert/strict';
import {test} from 'node:test';

import {findBase, parseChangedLines, toAnnotation, toRanges} from '../changed-lines.mjs';
import {measureChangedCoverage} from '../changed-coverage.mjs';

const diff = [
    'diff --git a/src/a.ts b/src/a.ts', '--- a/src/a.ts', '+++ b/src/a.ts',
    '@@ -3 +3,2 @@ function a() {', '-old', '+new', '+new',
    '@@ -10,2 +11,0 @@', '-gone', '-gone',
    '@@ -20 +19 @@', '-x', '+y',
    'diff --git a/src/new.ts b/src/new.ts', '--- /dev/null', '+++ b/src/new.ts', '@@ -0,0 +1,2 @@', '+one', '+two',
    'diff --git a/src/old.ts b/src/old.ts', '--- a/src/old.ts', '+++ /dev/null', '@@ -1 +0,0 @@', '-one',
].join('\n');

test('finds added and edited lines, and nothing for removed code', () => {
    const changed = parseChangedLines(diff);

    assert.deepEqual([...changed.keys()], ['src/a.ts', 'src/new.ts']);
    assert.deepEqual([...changed.get('src/a.ts')], [3, 4, 19]);
    assert.deepEqual([...changed.get('src/new.ts')], [1, 2]);
});

test('has no commit to compare with on a manual run or the first push of a branch', () => {
    assert.equal(findBase(''), null);
    assert.equal(findBase('0000000000000000000000000000000000000000'), null);
    assert.equal(findBase('abc123'), 'abc123');
});

test('counts only changed lines that hold code, and names the ones no test runs', () => {
    const at = (line) => ({start: {line}, end: {line}});
    const coverage = {
        // Line 3 has two statements, one of them run. Line 4 holds no code. Line 8 is untested but did not change.
        'src/a.ts': {statementMap: {0: at(3), 1: at(3), 2: at(8), 3: at(19)}, s: {0: 0, 1: 4, 2: 0, 3: 0}},
    };
    const result = measureChangedCoverage(parseChangedLines(diff), coverage);

    assert.deepEqual(result, {files: [{file: 'src/a.ts', total: 2, missed: [19]}], total: 2, covered: 1, percent: 50});
});

test('passes a change without testable code', () => {
    assert.equal(measureChangedCoverage(new Map([['src/styles.ts', new Set([1])]]), {}).percent, 100);
});

test('joins neighbouring lines into one range', () => {
    assert.deepEqual(toRanges(new Set([9, 4, 3, 5])), [[3, 5], [9, 9]]);
});

test('keeps text from breaking out of an annotation', () => {
    assert.equal(
        toAnnotation({file: 'src/a.ts', line: 3, title: 'React: refs, twice', message: 'one\n::error::two'}),
        '::warning file=src/a.ts,line=3,endLine=3,title=React%3A refs%2C twice::one%0A::error::two'
    );
});
