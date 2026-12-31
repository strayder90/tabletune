import assert from 'node:assert/strict';
import {lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {afterEach, beforeEach, test} from 'node:test';

import {checkGate, checkPaths, checkSkills} from '../check-setup.mjs';

const LINK = '.claude/skills/forms';
let root;

beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'ai-setup-'));
    mkdirSync(join(root, '.ai/skills/forms'), {recursive: true});
    mkdirSync(join(root, '.claude/skills'), {recursive: true});
    writeFileSync(join(root, '.ai/skills/forms/SKILL.md'), '---\nname: forms\ndescription: How forms work.\n---\n');
});

afterEach(() => rmSync(root, {recursive: true, force: true}));

test('requires the implementation rule to reach both agent entry points, the pipeline and review', () => {
    const gate = '.ai/rules/implementation-gate.md';

    assert.deepEqual(checkGate(root), [`Missing mandatory rule ${gate}`]);
    mkdirSync(join(root, '.ai/rules'));
    mkdirSync(join(root, '.ai/orchestration'));
    writeFileSync(join(root, gate), 'Required checks');
    for (const file of ['AGENTS.md', 'CLAUDE.md', '.ai/orchestration/pipeline.md', '.ai/rules/review-rubric.md']) {
        writeFileSync(join(root, file), `Read ${gate}`);
    }
    assert.deepEqual(checkGate(root), []);
    writeFileSync(join(root, 'CLAUDE.md'), 'Old rules');
    assert.deepEqual(checkGate(root), [`CLAUDE.md must reference ${gate}`]);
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
