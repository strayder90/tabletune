#!/usr/bin/env node
/**
 * Writes the notes of a new release from the commit messages since the previous one. GitHub's own notes list only pull requests,
 * and most changes here are pushed to develop directly.
 *
 * Run it before the tag of the new release exists.
 * Usage: node scripts/ci/release-notes.mjs <version> <file>
 */
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

import {findLatestRelease, git} from './version.mjs';

/** GitHub refuses very long notes, which must not happen after the deployment has already succeeded. */
const MAX_COMMITS = 300;

/** An `@` as in "Bump @types/node" would mention, and notify, whoever has that name. */
const withoutMentions = (text) => text.replaceAll('@', '@<!-- -->');

export function describeRelease({version, previous, commits, repositoryUrl}) {
    if (!previous) return 'The first release with a version number.\n';
    const listed = commits.slice(0, MAX_COMMITS).map(({sha, subject}) => `- ${withoutMentions(subject)} (${sha})`);
    const rest = commits.length - listed.length;

    return [
        '## Changes', '', ...listed, ...(rest > 0 ? [`- And ${rest} more commits`] : []), '',
        `[Compare with ${previous}](${repositoryUrl}/compare/${previous}...${version})`, '',
    ].join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const [version, file] = process.argv.slice(2);
    const previous = findLatestRelease(git('tag', '--list', 'v*').split('\n'));
    const log = previous ? git('log', '--no-merges', '--format=%h%x09%s', `${previous}..HEAD`) : '';
    const commits = log.split('\n').filter(Boolean).map((line) => {
        const [sha, ...subject] = line.split('\t');

        return {sha, subject: subject.join('\t')};
    });

    writeFileSync(file, describeRelease({
        version, previous, commits, repositoryUrl: `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}`,
    }));
}
