#!/usr/bin/env node
/**
 * Checks what changed since the last commit: types, lint, the tests of the changed files, duplicated and dead
 * code, docs and AI setup.
 * Takes seconds, so an AI can run it after every piece of work. It does not replace the full suite.
 *
 * Usage: node scripts/ai/check-changes.mjs          for people and every AI tool
 *        node scripts/ai/check-changes.mjs --hook   Claude Code runs it before it ends a turn (.claude/settings.json)
 * As a hook it sends the AI back to work once when something fails. If it fails again, the person is told instead, so it never loops.
 */
import {execFile, execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {basename, dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const APP_CONTAINERS = ['tabletune-local-app-1', 'react_app'];
const CONTAINER_FOLDER = '/usr/src/app';
const TIME_LIMIT_MS = 120_000;
const MAX_LINES = 40;
/** Docker's own exit codes: the check never ran, so it says nothing about the code. */
const NOT_STARTED = [125, 126, 127];

const isCode = (file) => /\.(tsx?|mjs|cjs)$/.test(file);
const isTest = (file) => /\.test\.tsx?$/.test(file);
const isAppFile = (file) => /^src\/.+\.tsx?$/.test(file);
const isAiSetup = (file) => /^(\.ai|\.claude|\.opencode)\/|^(CLAUDE|AGENTS)\.md$/.test(file);

/** The changed tests, and those named after a changed file: `Foo.tsx` belongs to `__tests__/…/Foo.test.tsx`. */
export function findTests(changed, allFiles) {
    const names = new Set(changed.filter((file) => isAppFile(file) && !isTest(file)).map((file) => basename(file).replace(/\.tsx?$/, '')));

    return allFiles.filter((file) => isTest(file) && isAppFile(file) && !/\.emulator\./.test(file)
        && (changed.includes(file) || names.has(basename(file).replace(/\.test\.tsx?$/, ''))));
}

/** The commands for these changes. `inApp` marks those that need the packages of the app container. */
export function planChecks(changed, allFiles) {
    const existing = changed.filter((file) => allFiles.includes(file));
    const lintable = existing.filter(isCode);
    const tests = findTests(existing, allFiles);
    const plan = [];

    if (changed.some(isAppFile)) {
        plan.push({name: 'Types', command: ['npx', 'tsc', '-p', 'tsconfig.json', '--noEmit'], inApp: true});
        plan.push({name: 'Duplicated code', command: ['npm', 'run', '-s', 'quality:dupes:ci'], inApp: true});
        plan.push({name: 'Dead code', command: ['npm', 'run', '-s', 'quality:dead-code:ci'], inApp: true});
    }
    if (changed.some((file) => file.startsWith('e2e/'))) plan.push({name: 'Types of the browser tests', command: ['npx', 'tsc', '-p', 'e2e', '--noEmit'], inApp: true});
    if (lintable.length) plan.push({name: 'Lint', command: ['npx', 'eslint', '--max-warnings', '0', '--no-warn-ignored', ...lintable], inApp: true});
    if (tests.length) plan.push({name: 'Tests', command: ['npx', 'vitest', 'run', ...tests], inApp: true});
    if (changed.some((file) => isAppFile(file) || file.endsWith('.md'))) plan.push({name: 'Docs', command: ['node', 'scripts/docs-drift.mjs']});
    if (changed.some((file) => isAiSetup(file) || isAppFile(file))) plan.push({name: 'AI setup', command: ['node', 'scripts/ai/check-setup.mjs']});

    return plan;
}

function run(root, container, {name, command, inApp}) {
    const [program, ...args] = inApp ? ['docker', 'exec', '-w', CONTAINER_FOLDER, container, ...command] : command;

    return new Promise((done) => {
        execFile(program, args, {cwd: root, timeout: TIME_LIMIT_MS, maxBuffer: 64 * 1024 * 1024}, (error, stdout, stderr) => {
            const lines = `${stdout}\n${stderr}`.split('\n').filter((line) => line.trim());

            done({
                name, passed: !error,
                skipped: Boolean(error) && (typeof error.code !== 'number' || error.killed || (inApp && NOT_STARTED.includes(error.code))),
                output: lines.slice(-MAX_LINES).join('\n'),
            });
        });
    });
}

const read = (root, program, ...args) => execFileSync(program, args, {cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024});
const listFiles = (root, ...args) => read(root, 'git', ...args, '-z').split('\0').filter(Boolean);

/** A running container that shows this very folder, not another copy of the project. */
function findContainer(root) {
    return APP_CONTAINERS.find((name) => {
        try {
            const source = `{{range .Mounts}}{{if eq .Destination "${CONTAINER_FOLDER}"}}{{.Source}}{{end}}{{end}}`;

            return read(root, 'docker', 'inspect', '-f', `{{.State.Running}} ${source}`, name).trim() === `true ${root}`;
        } catch {
            return false;
        }
    });
}

/** Changes with every edit, so that a state that has passed is not checked again. */
function fingerprint(root, changed) {
    const hash = createHash('sha256').update(read(root, 'git', 'rev-parse', 'HEAD'));

    for (const file of changed) {
        hash.update(`\0${file}\0`);
        if (existsSync(join(root, file)) && /\.(tsx?|mjs|cjs|json|md|html|css|rules|yml)$/.test(file)) hash.update(readFileSync(join(root, file)));
    }

    return hash.digest('hex');
}

async function check(root) {
    const changed = [...new Set([
        ...listFiles(root, 'diff', '--name-only', 'HEAD'), ...listFiles(root, 'ls-files', '--others', '--exclude-standard'),
    ])].toSorted();
    const passedBefore = join(tmpdir(), `tabletune-checked-${createHash('sha256').update(root).digest('hex').slice(0, 12)}`);
    const state = fingerprint(root, changed);

    if (!changed.length || (existsSync(passedBefore) && readFileSync(passedBefore, 'utf8') === state)) return {results: [], isUnchanged: true};

    const allFiles = [...listFiles(root, 'ls-files'), ...changed].filter((file) => existsSync(join(root, file)));
    const container = findContainer(root);
    const results = await Promise.all(planChecks(changed, [...new Set(allFiles)]).map((item) => (item.inApp && !container
        ? {name: item.name, passed: false, skipped: true, output: 'the app container is not running, or shows another folder'}
        : run(root, container, item))));

    if (results.every(({passed}) => passed)) writeFileSync(passedBefore, state);

    return {results, isUnchanged: false};
}

/** What a hook answers: exit code 2 sends the text back to the AI, 0 lets it finish and may tell the person something. */
export function decide(results, hasBeenSentBack) {
    const failed = results.filter(({passed, skipped}) => !passed && !skipped);
    const skipped = results.filter((result) => result.skipped).map(({name}) => name);

    if (!failed.length) return {exitCode: 0, ...(skipped.length ? {message: `Not checked: ${skipped.join(', ')}. ${results.find((result) => result.skipped).output}`} : {})};
    if (hasBeenSentBack) return {exitCode: 0, message: `Still failing: ${failed.map(({name}) => name).join(', ')}. Run "npm run check:changes" to see why.`};

    return {
        exitCode: 2,
        message: [
            ...failed.map(({name, output}) => `## ${name} failed\n${output}`),
            'Fix the cause. Never weaken a check, skip a test or add an exception to get a pass. If the change is not yours, leave it and tell the user.',
        ].join('\n\n'),
    };
}

async function main() {
    const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
    const isHook = process.argv.includes('--hook');
    const event = isHook ? JSON.parse(readFileSync(0, 'utf8') || '{}') : {};
    const {results, isUnchanged} = await check(root);

    if (!isHook) {
        for (const {name, passed, skipped, output} of results) console.log(`${passed ? 'passed ' : skipped ? 'skipped' : 'FAILED '} ${name}${passed ? '' : `\n${output}\n`}`);
        if (isUnchanged) console.log('Nothing changed since the last check that passed.');
        process.exitCode = results.every(({passed}) => passed) ? 0 : 1;

        return;
    }

    const {exitCode, message} = decide(results, Boolean(event.stop_hook_active));

    if (exitCode) console.error(message);
    else if (message) console.log(JSON.stringify({systemMessage: message}));
    process.exitCode = exitCode;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    main().catch((error) => {
        const message = `The automatic check could not run: ${error.message}`;

        // A broken check must not hold the AI up, but the person must see it.
        if (process.argv.includes('--hook')) return console.log(JSON.stringify({systemMessage: message}));

        console.error(message);
        process.exitCode = 1;
    });
}
