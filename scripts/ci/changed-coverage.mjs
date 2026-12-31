/** How much of the changed code the tests run. */

/** Match the application sources instrumented by vitest.config.ts. */
export function isCoveredSource(file) {
    return /^src\/.*\.tsx?$/.test(file) && !/^src\/(config|testing)\/|\/__tests__\/|\.d\.ts$/.test(file);
}

/** Compare unrounded counts. A large tested file must never mask a small untested one. */
export function passesChangedCoverage({files, missing}) {
    return !missing.length && files.every(({total, missed}) => missed.length * 10 < total);
}

/** True or false for every line that starts a statement: did a test run it? */
function readLineHits({statementMap, s}) {
    const hits = new Map();

    for (const [id, {start}] of Object.entries(statementMap)) {
        hits.set(start.line, Boolean(hits.get(start.line)) || s[id] > 0);
    }

    return hits;
}

/**
 * @param changed map of file path to changed line numbers
 * @param coverage Istanbul coverage, keyed by path from the project root
 */
export function measureChangedCoverage(changed, coverage) {
    const files = [];
    const missing = [];

    for (const [file, lines] of changed) {
        if (!lines.size || !isCoveredSource(file)) continue;
        if (!coverage[file]) {
            missing.push(file);
            continue;
        }
        const hits = readLineHits(coverage[file]);
        const testable = [...lines].filter((line) => hits.has(line));
        const missed = testable.filter((line) => !hits.get(line));

        if (testable.length > 0) files.push({file, total: testable.length, missed});
    }
    const total = files.reduce((sum, file) => sum + file.total, 0);
    const covered = total - files.reduce((sum, {missed}) => sum + missed.length, 0);

    return {files, missing, total, covered, percent: total === 0 ? null : (100 * covered) / total};
}
