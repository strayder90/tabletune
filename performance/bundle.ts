import {measureDownload} from './download.ts';
import {record} from './record.ts';

/** The build that customers get, without the probes of the benchmark. */
const {files, startupFiles, initialKiB, totalKiB} = measureDownload('node_modules/.cache/perf-prod');

record({name: 'JavaScript at startup, compressed', metric: 'initialKiB', value: initialKiB, diagnostics: {files: startupFiles}});
record({name: 'all JavaScript, compressed', metric: 'totalKiB', value: totalKiB, diagnostics: {files: files.length}});
for (const {label, raw, gzip, isInitial} of files.slice(0, 10)) {
    record({name: `file ${label}${isInitial ? ', at startup' : ''}`, metric: 'chunkKiB', value: raw, diagnostics: {gzipKiB: gzip}});
}
