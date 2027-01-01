#!/usr/bin/env node
/**
 * docs-drift.mjs — detect stale constant claims in knowledge docs.
 *
 * Each CHECKS entry declares a "source of truth" constant in a src file and a
 * set of doc globs to scan. Any doc line whose claim differs from the current
 * src value (e.g. src says `PAGE_SIZE = 6` but docs still say `PAGE_SIZE = 7`
 * or `7 rows per page`) is reported as drift.
 *
 * Exit codes:
 *   0 — no drift
 *   1 — at least one stale claim found
 *   2 — configuration/IO error (unreadable src file, srcPattern never matched,
 *       a literal docGlob path does not exist, or a wildcard docGlob matched
 *       no files while its base directory exists and is non-empty)
 *
 * Env:
 *   DOCS_DRIFT_EXTRA_GLOBS — colon-separated globs appended to every check's
 *   docGlobs. Used for ad-hoc scans (e.g. negative tests) without touching
 *   tracked docs: `DOCS_DRIFT_EXTRA_GLOBS=/tmp/stale.md npm run docs:drift`.
 */
import {readFileSync, readdirSync, statSync} from 'fs';
import {resolve, relative, dirname, sep} from 'path';
import {fileURLToPath} from 'url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Normalizes a claimed value for comparison. Numeric constants are written
 * variously as `30_000`, `30000`, or `30,000` across src and docs, so compare
 * the digit string only. Override per check when raw comparison is needed.
 */
function normalizeNumeric(raw) {
    return raw.replace(/\D/g, '');
}

const CHECKS = [
    {
        label: 'PAGE_SIZE',
        srcFile: 'src/modules/dashboard/components/RecentActivityCard.tsx',
        srcPattern: /const PAGE_SIZE = (\d+);/,
        // `(\d+) per page` / `exceeds (\d+) items` catch prose claims
        // ("paginated 6 per page", "exceeds 6 items"). Comparison is
        // value-normalized, so claims that match the src PAGE_SIZE are clean;
        // only differing values (e.g. events' "10 per page") drift.
        docPatterns: [
            /PAGE_SIZE = (\d+)/,
            /(\d+) rows per page/,
            /(\d+)-per-page/,
            /exceeds (\d+) items/,
            /(\d+) per page/,
        ],
        docGlobs: [
            '.ai/context/dashboard-data-contract.md',
            'docs/features/recent-activity-card.md',
            'docs/pages/dashboard.md',
            'docs/architecture/firestore-data-model.md',
            'docs/pages/testing.md',
        ],
    },
    {
        label: 'DIVIDER_MARGIN',
        srcFile: 'src/modules/dashboard/components/RecentActivityCard.tsx',
        srcPattern: /Divider.*borderPrimary.*mb: (\d+)/,
        // `borderPrimary` pins the RecentActivityCard header divider claim —
        // other dividers carrying their own `mb` on the same line stay clean.
        docPatterns: [/Divider.*borderPrimary.*mb: (\d+)/],
        docGlobs: [
            '.ai/context/dashboard-data-contract.md',
            'docs/features/recent-activity-card.md',
            'docs/pages/dashboard.md',
            'docs/architecture/firestore-data-model.md',
            'docs/pages/testing.md',
        ],
    },
    {
        label: 'DASHBOARD_TICK_MS',
        srcFile: 'src/modules/dashboard/utils/dashboardOverview.ts',
        srcPattern: /DASHBOARD_TICK_MS = ([\d_]+)/,
        docPatterns: [
            /DASHBOARD_TICK_MS = ([\d_]+)/,
            /DASHBOARD_TICK_MS[\s`]*\(([\d_]+)\)/,
        ],
        docGlobs: [
            '.ai/context/dashboard-data-contract.md',
            'docs/pages/dashboard.md',
            'docs/features/recent-activity-card.md',
            'docs/features/live-status-card.md',
            '.ai/context/key-patterns.md',
            '.ai/skills/data-firestore/SKILL.md',
        ],
    },
    {
        label: 'PREVIEW_MAX_HEIGHT',
        srcFile: 'src/modules/dashboard/components/EventFloorPreview.tsx',
        srcPattern: /PREVIEW_MAX_HEIGHT = (\d+)/,
        docPatterns: [/PREVIEW_MAX_HEIGHT = (\d+)/, /PREVIEW_MAX_HEIGHT[\s`]*(\d+)/],
        docGlobs: ['docs/pages/dashboard.md', '.ai/context/dashboard-data-contract.md'],
    },
    {
        label: 'ACTIVITY_FEED_LIMIT',
        srcFile: 'src/modules/dashboard/utils/dashboardOverview.ts',
        srcPattern: /ACTIVITY_FEED_LIMIT = (\d+)/,
        docPatterns: [/ACTIVITY_FEED_LIMIT = (\d+)/],
        docGlobs: ['docs/features/recent-activity-card.md'],
    },
];

// Optional extra globs (colon-separated) appended to every check's docGlobs.
const extraGlobs = (process.env.DOCS_DRIFT_EXTRA_GLOBS ?? '')
    .split(':')
    .map((glob) => glob.trim())
    .filter(Boolean);

const errors = new Set();
const drifts = new Set();
let filesScanned = 0;

/**
 * Converts a glob (`**`, `*`, `?`) to an anchored RegExp. A double-star
 * followed by a slash matches any number of leading directory segments,
 * including zero.
 */
function globToRegExp(glob) {
    let out = '';
    for (let i = 0; i < glob.length; i++) {
        const c = glob[i];
        if (c === '*') {
            if (glob[i + 1] === '*') {
                out += '.*';
                i++;
                if (glob[i + 1] === '/') i++; // `**/` also matches zero dirs
            } else {
                out += '[^/]*';
            }
        } else if (c === '?') {
            out += '[^/]';
        } else {
            out += c.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');
        }
    }
    return new RegExp(`^${out}$`);
}

/** Recursively collects files under `dir`. */
function walk(dir, acc = []) {
    let entries;
    try {
        entries = readdirSync(dir);
    } catch {
        return acc;
    }
    for (const entry of entries) {
        const full = resolve(dir, entry);
        let st;
        try {
            st = statSync(full);
        } catch {
            continue;
        }
        if (st.isDirectory()) walk(full, acc);
        else if (st.isFile()) acc.push(full);
    }
    return acc;
}

/**
 * Expands a docGlob into absolute file paths. Literal globs must exist
 * (a deleted doc silently shrinking coverage is itself a config error);
 * wildcard globs matching nothing are allowed only when the base directory
 * is missing or empty — a non-empty base matching zero files is also a
 * config error (a renamed/typo'd glob silently shrinking coverage).
 */
function expandGlob(glob) {
    const normalized = glob.split('/').join(sep);
    if (!glob.includes('*') && !glob.includes('?')) {
        const full = resolve(root, normalized);
        if (!exists(full)) {
            errors.add(`config error: docGlob does not exist: ${glob}`);
            return [];
        }
        return [full];
    }
    const firstWildcard = normalized.search(/[*?]/);
    // Base dir = the literal segment(s) BEFORE the first wildcard; a glob
    // starting with `*`/`**` has no literal prefix, so scan from the repo root.
    const sepBeforeWildcard = normalized.lastIndexOf(sep, firstWildcard);
    const dirPrefix = sepBeforeWildcard === -1 ? '' : normalized.slice(0, sepBeforeWildcard);
    const re = globToRegExp(normalized);
    const matches = walk(resolve(root, dirPrefix)).filter((file) => {
        const relPath = relative(root, file);
        return re.test(file) || re.test(relPath);
    });
    if (matches.length === 0) {
        const base = resolve(root, dirPrefix);
        if (exists(base)) {
            let entryCount;
            try {
                entryCount = readdirSync(base).length;
            } catch {
                entryCount = 0;
            }
            if (entryCount > 0) {
                errors.add(`config error: docGlob matched no files: ${glob}`);
                return [];
            }
        }
    }
    return matches;
}

function exists(path) {
    try {
        statSync(path);
        return true;
    } catch {
        return false;
    }
}

/** Extracts the current value of a check's constant from its src file. */
function getSrcValue(check) {
    const full = resolve(root, check.srcFile);
    let content;
    try {
        content = readFileSync(full, 'utf-8');
    } catch {
        errors.add(`config error: cannot read src file: ${check.srcFile}`);
        return null;
    }
    const match = check.srcPattern.exec(content);
    if (!match || match[1] === undefined) {
        errors.add(`config error: srcPattern did not match in ${check.srcFile} (check: ${check.label})`);
        return null;
    }
    return {raw: match[1], normalized: (check.normalize ?? normalizeNumeric)(match[1])};
}

/** Path shown in reports: relative when inside the repo, absolute otherwise. */
function displayPath(file) {
    const relPath = relative(root, file);
    return relPath.startsWith('..') ? file : relPath;
}

for (const check of CHECKS) {
    const srcValue = getSrcValue(check);
    if (srcValue === null) continue;

    const globs = [...check.docGlobs, ...extraGlobs];
    const files = [...new Set(globs.flatMap(expandGlob))];

    for (const file of files) {
        let lines;
        try {
            lines = readFileSync(file, 'utf-8').split('\n');
        } catch {
            errors.add(`config error: cannot read doc file: ${file}`);
            continue;
        }
        filesScanned++;
        lines.forEach((line, idx) => {
            // Join with the next line so claims spanning a line break
            // ("…redraws at `DASHBOARD_TICK_MS`\n(30_000) …") match.
            // Matches that START on the continuation line are skipped — their
            // own window (idx + 1) reports them with the correct line number.
            const window = idx + 1 < lines.length ? `${line}\n${lines[idx + 1]}` : line;
            for (const pattern of check.docPatterns) {
                const globalPattern = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`);
                for (const match of window.matchAll(globalPattern)) {
                    if (match.index >= line.length + 1) continue;
                    const docValue = (check.normalize ?? normalizeNumeric)(match[1]);
                    if (docValue !== srcValue.normalized) {
                        drifts.add(
                            `drift: ${displayPath(file)}:${idx + 1} ${check.label}: docs say ${match[1]}, src says ${srcValue.raw}`,
                        );
                    }
                }
            }
        });
    }
}

/** Support looks up every code of an error there, and has to read the same words as the customer. */
function checkErrorCatalog(srcFile, doc) {
    const source = readFileSync(resolve(root, srcFile), 'utf-8');
    const text = readFileSync(resolve(root, doc), 'utf-8');
    const entries = [...source.matchAll(/^ {4}'(TT-[A-Z]+-\d{3})': entry\('[a-z ]+', '(.*?)'(?:, .*)?\),$/gm)];
    const described = new Map(text.split(/^### /m).slice(1).map((section) => [section.slice(0, section.indexOf('\n')).trim(), section]));

    // An entry written in another way would be left out without a word.
    if (!entries.length || entries.length !== (source.match(/'TT-[A-Z]+-\d{3}':/g) ?? []).length) {
        errors.add(`config error: not every entry of ${srcFile} could be read; keep each on one line`);
    }

    for (const [, code, message] of entries) {
        if (!described.has(code)) drifts.add(`drift: ${doc} does not describe ${code}`);
        else if (!described.get(code).includes(message)) drifts.add(`drift: ${doc} ${code}: the explanation differs from ${srcFile}`);
    }

    for (const code of described.keys()) {
        if (!entries.some(([, known]) => known === code)) drifts.add(`drift: ${doc} describes ${code}, which ${srcFile} does not have`);
    }
}

checkErrorCatalog('src/utils/errors/catalog.ts', 'docs/engineering/error-catalog.md');

for (const error of errors) {
    console.error(error);
}
for (const drift of drifts) {
    console.log(drift);
}

const summary = `${drifts.size} drift(s) across ${CHECKS.length} checks (${filesScanned} files scanned)`;
if (errors.size > 0) {
    console.error(summary);
    process.exit(2);
}
if (drifts.size > 0) {
    console.log(summary);
    process.exit(1);
}
console.log(`0 drifts (${CHECKS.length} checks, ${filesScanned} files scanned)`);
