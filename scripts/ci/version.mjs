#!/usr/bin/env node
/**
 * Decides which version a deployment gets.
 *
 * Production: the next version after the newest release, v1.0.0 for the first one. Deploying a released commit again keeps its
 * version. Staging: the newest release, how many commits came after it, and the commit, such as v1.2.0-12-g82982eb. No tag.
 *
 * Env: TARGET, staging or production; BUMP, patch, minor or major. Writes `version` and `is_new` for the next workflow steps.
 * Usage: node scripts/ci/version.mjs
 */
import {execFileSync} from 'node:child_process';
import {appendFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const RELEASE_TAG = /^v(\d+)\.(\d+)\.(\d+)$/;

export const git = (...args) => execFileSync('git', args, {encoding: 'utf8', maxBuffer: 64 * 1024 * 1024}).trim();

const parse = (tag) => RELEASE_TAG.exec(tag).slice(1).map(Number);

/** The highest version among the tags, or null before the first release. Older `release-…` tags do not count. */
export function findLatestRelease(tags) {
    const releases = tags.filter((tag) => RELEASE_TAG.test(tag)).sort((a, b) => {
        const [left, right] = [parse(a), parse(b)];
        const part = left.findIndex((number, index) => number !== right[index]);

        return part < 0 ? 0 : left[part] - right[part];
    });

    return releases.at(-1) ?? null;
}

export function nextVersion(latest, bump) {
    if (!latest) return 'v1.0.0';
    const [major, minor, patch] = parse(latest);

    switch (bump) {
        case 'major': return `v${major + 1}.0.0`;
        case 'minor': return `v${major}.${minor + 1}.0`;
        case 'patch': return `v${major}.${minor}.${patch + 1}`;
        default: throw new Error(`Unknown kind of release: "${bump}". Use patch, minor or major.`);
    }
}

/** `commits` is how many commits this build has that the newest release does not. */
export function decideVersion({target, bump, latest, commits, sha}) {
    if (latest && commits === 0) return {version: latest, isNew: false};

    if (target === 'production') return {version: nextVersion(latest, bump), isNew: true};

    return {version: `${latest ?? 'v0.0.0'}-${commits}-g${sha}`, isNew: false};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const {TARGET: target, BUMP: bump, GITHUB_OUTPUT: output} = process.env;
    const latest = findLatestRelease(git('tag', '--list', 'v*').split('\n'));

    if (target === 'production' && latest && Number(git('rev-list', '--count', `HEAD..${latest}`)) > 0) {
        throw new Error(`This commit is older than the released ${latest}. Production only moves forward.`);
    }
    const {version, isNew} = decideVersion({
        target, bump, latest, sha: git('rev-parse', '--short=7', 'HEAD'),
        commits: Number(git('rev-list', '--count', latest ? `${latest}..HEAD` : 'HEAD')),
    });

    console.log(`${target}: ${version}${isNew ? ' (new release)' : ''}`);

    if (output) appendFileSync(output, `version=${version}\nis_new=${isNew}\n`);
}
