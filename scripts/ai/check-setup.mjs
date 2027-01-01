#!/usr/bin/env node
/**
 * Checks what the AI tools are told: every skill can be loaded, and every file that the instructions name exists.
 * A rule that points at nothing is worse than no rule, because it is believed.
 *
 * Usage: node scripts/ai/check-setup.mjs [--fix]
 * `--fix` repairs the links in .claude/skills. Git writes them as plain text files where `core.symlinks` is off, and the skill is lost.
 */
import {existsSync, lstatSync, readdirSync, readFileSync, rmSync, symlinkSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const SKILLS = '.ai/skills';
const LINKS = '.claude/skills';
/** What the tools load by themselves, or follow as rules. History and lessons may name files that are gone. */
const INSTRUCTIONS = ['CLAUDE.md', 'AGENTS.md', '.ai/rules', SKILLS, '.claude/agents', '.opencode/agents', '.ai/orchestration'];
const GATE = '.ai/rules/implementation-gate.md';
const ENTRY_POINTS = ['AGENTS.md', 'CLAUDE.md', '.ai/orchestration/pipeline.md', '.ai/rules/review-rubric.md'];
/** Files that everybody has to follow, and where they must be named. */
const REQUIRED = {
    [GATE]: ENTRY_POINTS,
    '.ai/skills/error-handling/SKILL.md': [...ENTRY_POINTS, GATE],
};
/** A path in backticks from the top of the project, without placeholders such as `<feature>` or `*`. */
const NAMED_PATH = /`((?:src|scripts|docs|e2e|performance|\.ai|\.claude|\.config|\.github|\.opencode)\/[\w./@-]+)`/g;

const isFile = (path) => existsSync(path) && lstatSync(path).isFile();

/** A valid rule is ineffective if the implementer or reviewer no longer loads it. */
export function checkRequired(root) {
    return Object.entries(REQUIRED).flatMap(([rule, places]) => {
        if (!isFile(join(root, rule))) return [`Missing mandatory rule ${rule}`];

        return places.filter((path) => !isFile(join(root, path)) || !readFileSync(join(root, path), 'utf8').includes(rule))
            .map((path) => `${path} must reference ${rule}`);
    });
}

/** Skills that Claude Code cannot load, each with the reason. */
export function checkSkills(root, fix = false) {
    const problems = [];

    for (const {name} of readdirSync(join(root, SKILLS), {withFileTypes: true}).filter((entry) => entry.isDirectory())) {
        const target = `../../${SKILLS}/${name}`;
        const link = join(root, LINKS, name);

        // Only a file that Git wrote in place of the link. Anything else there may be somebody's work.
        if (fix && isFile(link) && readFileSync(link, 'utf8').trim() === target) rmSync(link);
        if (fix && !lstatSync(link, {throwIfNoEntry: false})) symlinkSync(target, link);

        if (!existsSync(join(link, 'SKILL.md'))) {
            problems.push(`${LINKS}/${name} does not lead to the skill. Run: node scripts/ai/check-setup.mjs --fix`);
            continue;
        }

        const head = /^---\n([\s\S]*?)\n---/.exec(readFileSync(join(link, 'SKILL.md'), 'utf8'))?.[1] ?? '';

        if (!new RegExp(`^name: *${name}$`, 'm').test(head)) problems.push(`${SKILLS}/${name}/SKILL.md needs "name: ${name}" at the top`);
        if (!/^description: *\S/m.test(head)) problems.push(`${SKILLS}/${name}/SKILL.md needs a description, or it is never chosen`);
    }

    return problems;
}

function listMarkdown(path) {
    if (!existsSync(path)) return [];
    if (lstatSync(path).isFile()) return [path];

    return readdirSync(path, {recursive: true}).map(String).filter((name) => name.endsWith('.md')).map((name) => join(path, name));
}

/** Files that the instructions name but that do not exist. */
export function checkPaths(root) {
    return INSTRUCTIONS.flatMap((start) => listMarkdown(join(root, start))).flatMap((file) => {
        const text = readFileSync(file, 'utf8');
        const named = [...text.matchAll(NAMED_PATH)].filter(([, path]) => !existsSync(join(root, path)));

        return named.map(({1: path, index}) => `${file.slice(root.length + 1)}:${text.slice(0, index).split('\n').length} names ${path}, which does not exist`);
    });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
    const problems = [...checkSkills(root, process.argv.includes('--fix')), ...checkPaths(root), ...checkRequired(root)];

    for (const problem of problems) console.error(problem);
    console.log(problems.length ? `${problems.length} problem(s) in the AI setup` : 'The AI setup is in order');
    process.exitCode = problems.length ? 1 : 0;
}
