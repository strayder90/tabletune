/** Which lines a change adds or edits, so CI can judge new code apart from old code. */
import {execFileSync} from 'node:child_process';

/** Reads `git diff --unified=0` output into a map of file path to the line numbers it adds or edits. */
export function parseChangedLines(diff) {
    const changed = new Map();
    let lines;

    for (const row of diff.split('\n')) {
        if (row.startsWith('+++ ')) {
            lines = row.startsWith('+++ b/') ? new Set() : undefined;

            if (lines) changed.set(row.slice(6), lines);
        }
        const hunk = /^@@ -\S+ \+(\d+)(?:,(\d+))? @@/.exec(row);

        if (hunk && lines) {
            const start = Number(hunk[1]);
            const count = Number(hunk[2] ?? 1);

            for (let line = start; line < start + count; line++) lines.add(line);
        }
    }

    return changed;
}

/** The commit to compare with. A manual run or the first push of a branch has none, which gives null. */
export function findBase(sha = process.env.BASE_SHA) {
    return sha && !/^0+$/.test(sha) ? sha : null;
}

export function readChangedLines(base, workingTree = false) {
    const diff = execFileSync(
        'git',
        ['diff', '--unified=0', '--no-color', '--no-ext-diff', '--diff-filter=ACMR', workingTree ? base : `${base}...HEAD`, '--', 'src'],
        {encoding: 'utf8', maxBuffer: 256 * 1024 * 1024}
    );

    return parseChangedLines(diff);
}

/** Turns line numbers into ranges, so ten missed lines in a row are one note: [3, 4, 5, 9] becomes [[3, 5], [9, 9]]. */
export function toRanges(lines) {
    const ranges = [];

    for (const line of [...lines].sort((a, b) => a - b)) {
        const last = ranges.at(-1);

        if (last && line === last[1] + 1) last[1] = line;
        else ranges.push([line, line]);
    }

    return ranges;
}

/** A note GitHub shows on the changed line itself. */
export function toAnnotation({file, line, endLine = line, title, message}) {
    const escape = (text) => text.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
    const escapeProperty = (text) => escape(text).replace(/:/g, '%3A').replace(/,/g, '%2C');

    return `::warning file=${escapeProperty(file)},line=${line},endLine=${endLine},title=${escapeProperty(title)}::${escape(message)}`;
}
