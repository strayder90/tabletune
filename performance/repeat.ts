import {readFileSync, writeFileSync} from 'node:fs';

import type {Sample} from './metrics.ts';

/** Forgets what the broken parts of a run measured, or the named ones, and prints their names, so that run.sh can do them again. */
const dir = `.performance/${process.argv[2]}/`;
const {broken}: {broken: string[]} = JSON.parse(readFileSync(dir + 'report.json', 'utf8'));
const parts = [...new Set([...broken, ...process.argv.slice(3)])];
const samples = readFileSync(dir + 'samples.jsonl', 'utf8').trim().split('\n');

writeFileSync(dir + 'samples.jsonl', samples.filter((line) => !parts.includes((JSON.parse(line) as Sample).part ?? '')).map((line) => line + '\n').join(''));
process.stdout.write(parts.join(' '));
