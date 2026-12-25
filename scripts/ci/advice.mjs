#!/usr/bin/env node
/**
 * Shows advice on changed lines without failing the run: React's stricter rules, and code that Fallow's security scan
 * wants a person to look at. Both also report code that is fine, so they inform a review and never block it.
 *
 * Env: BASE_SHA, the commit to compare with.
 * Usage: node scripts/ci/advice.mjs <eslint JSON file> <fallow security JSON file>
 */
import {appendFileSync, readFileSync} from 'node:fs';
import {relative} from 'node:path';

import {findBase, readChangedLines, toAnnotation} from './changed-lines.mjs';

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

const [eslintFile, securityFile] = process.argv.slice(2);
const reactAdvice = readJson(eslintFile).flatMap(({filePath, messages}) => messages.map(({ruleId, line, message}) => ({
    file: relative(process.cwd(), filePath), line, title: `React: ${ruleId}`, message: message.split('\n')[0],
})));
const securityAdvice = readJson(securityFile).security_findings.map(({path, line, category, evidence}) => ({
    file: path, line, title: `Security: ${category}`, message: evidence,
}));

const base = findBase();
const changed = base ? readChangedLines(base) : new Map();
const advice = [...securityAdvice, ...reactAdvice].filter(({file, line}) => changed.get(file)?.has(line));

for (const item of advice) console.log(toAnnotation(item));

const text = [
    '## Advice on changed lines', '',
    advice.length === 0 ? 'Nothing to look at.' : 'These do not block. Check each one: some are fine as they are.', '',
    ...advice.map(({file, line, title, message}) => `- \`${file}:${line}\` **${title}**: ${message}`), '',
    `In the whole app: ${reactAdvice.length} React and ${securityAdvice.length} security notes.`, '',
].join('\n');

if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
else console.log(text);
