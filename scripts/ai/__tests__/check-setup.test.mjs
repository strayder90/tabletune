import assert from 'node:assert/strict';
import {lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {afterEach, beforeEach, test} from 'node:test';

import {checkPaths, checkRequired, checkSkills} from '../check-setup.mjs';

const LINK = '.claude/skills/forms';
let root;

beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'ai-setup-'));
    mkdirSync(join(root, '.ai/skills/forms'), {recursive: true});
    mkdirSync(join(root, '.claude/skills'), {recursive: true});
    writeFileSync(join(root, '.ai/skills/forms/SKILL.md'), '---\nname: forms\ndescription: How forms work.\n---\n');
});

afterEach(() => rmSync(root, {recursive: true, force: true}));

test('requires the rules for everybody to reach both agent entry points, the pipeline and review', () => {
    const gate = '.ai/rules/implementation-gate.md';
    const errors = '.ai/skills/error-handling/SKILL.md';
    const entryPoints = ['AGENTS.md', 'CLAUDE.md', '.ai/orchestration/pipeline.md', '.ai/rules/review-rubric.md'];

    assert.deepEqual(checkRequired(root), [`Missing mandatory rule ${gate}`, `Missing mandatory rule ${errors}`]);
    for (const folder of ['.ai/rules', '.ai/orchestration', '.ai/skills/error-handling']) mkdirSync(join(root, folder));
    for (const file of [errors, gate, ...entryPoints]) writeFileSync(join(root, file), `Read ${gate} and ${errors}`);
    assert.deepEqual(checkRequired(root), []);

    writeFileSync(join(root, 'CLAUDE.md'), `Read ${gate}`);
    assert.deepEqual(checkRequired(root), [`CLAUDE.md must reference ${errors}`]);
    writeFileSync(join(root, gate), 'Old rules');
    assert.deepEqual(checkRequired(root), [`CLAUDE.md must reference ${errors}`, `${gate} must reference ${errors}`]);
});

test('finds the text file that Git leaves in place of a link, and repairs it', () => {
    writeFileSync(join(root, LINK), '../../.ai/skills/forms');
    assert.match(checkSkills(root)[0], /does not lead to the skill/);

    assert.deepEqual(checkSkills(root, true), []);
    assert.ok(lstatSync(join(root, LINK)).isSymbolicLink());
});

test('links a new skill', () => {
    assert.equal(checkSkills(root).length, 1);
    assert.deepEqual(checkSkills(root, true), []);
});

test('leaves a file alone that somebody wrote there', () => {
    writeFileSync(join(root, LINK), 'my notes');

    assert.equal(checkSkills(root, true).length, 1);
    assert.equal(readFileSync(join(root, LINK), 'utf8'), 'my notes');
});

test('a skill without a description would never be chosen', () => {
    writeFileSync(join(root, '.ai/skills/forms/SKILL.md'), '---\nname: forms\n---\n');

    assert.match(checkSkills(root, true)[0], /needs a description/);
});

test('names the line of an instruction that points at nothing, and skips placeholders', () => {
    writeFileSync(join(root, 'CLAUDE.md'), 'Read `.ai/skills/forms/SKILL.md`\nand `src/gone.ts`, `src/modules/<feature>/`, `src/**`.\n');

    assert.deepEqual(checkPaths(root), ['CLAUDE.md:2 names src/gone.ts, which does not exist']);
});
