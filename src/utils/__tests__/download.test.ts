import {afterEach, beforeEach, expect, test, vi} from 'vitest';

import {downloadFile} from '@/utils/download';

let saved: string[];

beforeEach(() => {
    vi.useFakeTimers();
    saved = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click(this: HTMLAnchorElement) { saved.push(this.download); });
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:plan');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
});

test.each([
    ['Hall / 1st floor', 'Hall-1st-floor.json'],
    ['Кошица №2', 'Кошица-2.json'],
    ['../../etc', 'etc.json'],
    ['!!!', 'floor-plan.json'],
    ['', 'floor-plan.json'],
])('saves %j under a name every computer accepts', (name, file) => {
    downloadFile(new Blob(['{}']), name, 'json');
    expect(saved).toEqual([file]);
});

test('lets go of the file only after the browser has taken it', () => {
    downloadFile(new Blob(['{}']), 'Hall', 'json');
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(URL.revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:plan');
});
