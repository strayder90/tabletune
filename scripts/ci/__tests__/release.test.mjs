import assert from 'node:assert/strict';
import {test} from 'node:test';

import {describeRelease} from '../release-notes.mjs';
import {decideVersion, findLatestRelease, nextVersion} from '../version.mjs';

test('finds the highest release by number, not by text or by order', () => {
    assert.equal(findLatestRelease(['v1.10.0', 'v1.9.3', 'v1.2.0', 'v1.11.0-rc.1', 'release-develop-v239-4c7c477-20261222-212428', '']), 'v1.10.0');
    assert.equal(findLatestRelease(['release-master-v95-f424611-20260617-173704', '']), null);
});

test('raises the chosen part and resets the smaller ones', () => {
    assert.equal(nextVersion('v1.4.2', 'patch'), 'v1.4.3');
    assert.equal(nextVersion('v1.4.2', 'minor'), 'v1.5.0');
    assert.equal(nextVersion('v1.4.2', 'major'), 'v2.0.0');
    assert.equal(nextVersion(null, 'patch'), 'v1.0.0');
    assert.throws(() => nextVersion('v1.4.2', ''), /Unknown kind of release/);
});

test('gives production a new version, except for a commit that is already released', () => {
    const build = {target: 'production', bump: 'minor', latest: 'v1.4.2', sha: 'abc1234'};

    assert.deepEqual(decideVersion({...build, commits: 3}), {version: 'v1.5.0', isNew: true});
    assert.deepEqual(decideVersion({...build, commits: 0}), {version: 'v1.4.2', isNew: false});
});

test('names a staging build after the newest release and never releases it', () => {
    const build = {target: 'staging', bump: 'major', commits: 12, sha: '82982eb'};

    assert.deepEqual(decideVersion({...build, latest: 'v1.0.0'}), {version: 'v1.0.0-12-g82982eb', isNew: false});
    assert.deepEqual(decideVersion({...build, latest: null}), {version: 'v0.0.0-12-g82982eb', isNew: false});
});

test('lists the commits since the previous release without notifying anyone', () => {
    const notes = describeRelease({
        version: 'v1.1.0', previous: 'v1.0.0', repositoryUrl: 'https://github.com/o/r',
        commits: [{sha: 'aaa1111', subject: 'Bump @types/node'}, {sha: 'bbb2222', subject: 'Added a waiting list'}],
    });

    assert.match(notes, /- Added a waiting list \(bbb2222\)/);
    assert.doesNotMatch(notes, /@types/);
    assert.match(notes, /https:\/\/github\.com\/o\/r\/compare\/v1\.0\.0\.\.\.v1\.1\.0/);
});

test('keeps the notes short enough for GitHub, and the first release free of the whole history', () => {
    const commits = Array.from({length: 1000}, (_, index) => ({sha: 'abc1234', subject: `Change ${index}`}));

    assert.match(describeRelease({version: 'v2.0.0', previous: 'v1.0.0', commits, repositoryUrl: ''}), /And 700 more commits/);
    assert.doesNotMatch(describeRelease({version: 'v1.0.0', previous: null, commits, repositoryUrl: ''}), /Change/);
});
