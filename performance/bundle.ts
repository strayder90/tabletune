import {readFileSync, readdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

import {record} from './record.ts';

interface Chunk {
    file: string;
    css?: string[];
    imports?: string[];
}

/** The build that customers get, without the probes of the benchmark. */
const root = 'node_modules/.cache/perf-prod/';
const manifest: Record<string, Chunk> = JSON.parse(readFileSync(root + '.vite/manifest.json', 'utf8'));
const initial = new Set<string>();

function visit({file, imports = []}: Chunk): void {
    if (initial.has(file)) return;
    initial.add(file);
    for (const key of imports) visit(manifest[key]!);
}

visit(manifest['index.html']!);
const files = readdirSync(root + 'assets').filter((name) => name.endsWith('.js')).map((name) => {
    const content = readFileSync(`${root}assets/${name}`);
    // The part of the name after the last dash changes with the content.
    const label = name.replace(/-[\w-]{8}\.js$/, '');

    return {label, isInitial: initial.has('assets/' + name), raw: content.length / 1024, gzip: gzipSync(content).length / 1024};
}).sort((a, b) => b.raw - a.raw);
const total = (list: typeof files) => list.reduce((sum, {gzip}) => sum + gzip, 0);
const startup = files.filter(({isInitial}) => isInitial);

if (!startup.length) throw new Error('No entry JavaScript measured');
record({name: 'JavaScript at startup, compressed', metric: 'initialKiB', value: total(startup), diagnostics: {files: startup.length}});
record({name: 'all JavaScript, compressed', metric: 'totalKiB', value: total(files), diagnostics: {files: files.length}});
for (const {label, raw, gzip, isInitial} of files.slice(0, 10)) {
    record({name: `file ${label}${isInitial ? ', at startup' : ''}`, metric: 'chunkKiB', value: raw, diagnostics: {gzipKiB: gzip}});
}
