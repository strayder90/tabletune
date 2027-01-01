import {expect, test} from 'vitest';

import {RE2JS} from '../re2js';

test('a search with a regular expression ends in an error that names the reason, and never in an empty answer', () => {
    expect(() => RE2JS.compile()).toThrow('left out of this build');
});
