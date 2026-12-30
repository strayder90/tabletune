import assert from 'node:assert/strict';
import {test} from 'node:test';

import {compareSizes, describeSizes} from '../download-size.mjs';

const agreed = {initialKiB: 330, totalKiB: 1040};

test('small changes pass, and so does a smaller app', () => {
    assert.equal(compareSizes({initialKiB: 333, totalKiB: 1050}, agreed).passed, true);
    assert.equal(compareSizes({initialKiB: 200, totalKiB: 700}, agreed).passed, true);
});

test('a clearly bigger start or app fails, and the table shows which of the two', () => {
    const result = compareSizes({initialKiB: 331, totalKiB: 1100}, agreed);

    assert.equal(result.passed, false);
    assert.deepEqual(result.rows.map(({isTooMuch}) => isTooMuch), [false, true]);
    assert.match(describeSizes(result), /The whole app \| 1100 KiB \| 1040 KiB \| ❌ \+60 \| 850 KiB/);
    assert.equal(compareSizes({initialKiB: 345, totalKiB: 1040}, agreed).passed, false);
});

test('nobody crosses the limit in small steps', () => {
    assert.equal(compareSizes({initialKiB: 402, totalKiB: 1040}, {...agreed, initialKiB: 398}).passed, false);
});
