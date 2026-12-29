import {appendFileSync} from 'node:fs';

import type {Sample} from './metrics';

/** Every sample is on disk at once, so that a benchmark that breaks off leaves behind what it had. */
export function record(sample: Sample): void {
    const run = process.env.PERF_RUN;

    if (!run) throw new Error('Use the isolated performance runner');
    if (sample.error) process.stdout.write(`  ${sample.error}: ${sample.name}: ${sample.reason ?? ''}\n`);
    appendFileSync(`.performance/${run}/samples.jsonl`, JSON.stringify({part: process.env.PERF_PART, ...sample}) + '\n');
}
