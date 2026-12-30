import {readFileSync, readdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

interface Chunk {
    file: string;
    imports?: string[];
}

/** What customers download from a build made with `--manifest`, in KiB, the largest file first. */
export function measureDownload(root: string) {
    const manifest: Record<string, Chunk> = JSON.parse(readFileSync(root + '/.vite/manifest.json', 'utf8'));
    const initial = new Set<string>();

    function visit({file, imports = []}: Chunk): void {
        if (initial.has(file)) return;
        initial.add(file);
        for (const key of imports) visit(manifest[key]!);
    }

    visit(manifest['index.html']!);
    const files = readdirSync(root + '/assets').filter((name) => name.endsWith('.js')).map((name) => {
        const content = readFileSync(`${root}/assets/${name}`);
        // The part of the name after the last dash changes with the content.
        const label = name.replace(/-[\w-]{8}\.js$/, '');

        return {label, isInitial: initial.has('assets/' + name), raw: content.length / 1024, gzip: gzipSync(content).length / 1024};
    }).sort((a, b) => b.raw - a.raw);
    const startup = files.filter(({isInitial}) => isInitial);
    const total = (list: typeof files) => list.reduce((sum, {gzip}) => sum + gzip, 0);

    if (!startup.length) throw new Error('No entry JavaScript measured');

    return {files, startupFiles: startup.length, initialKiB: total(startup), totalKiB: total(files)};
}
