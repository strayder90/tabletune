import {describe, expect, test} from 'vitest';

import {displayText, displayVenueList} from '@modules/settings/utils/profileDisplay';

describe('displayText', () => {
    test('given a populated value, when rendered, then it is returned trimmed', () => {
        // GIVEN a stored value with padding
        // WHEN it is normalised
        // THEN the trimmed value is shown
        expect(displayText('  Maria  ')).toBe('Maria');
        expect(displayText('maria@luminus.org')).toBe('maria@luminus.org');
    });

    test('given an absent value, when rendered, then the em-dash placeholder is shown', () => {
        // GIVEN no value was stored
        // WHEN it is normalised
        // THEN the shared placeholder keeps the row readable
        expect(displayText(undefined)).toBe('—');
        expect(displayText(null)).toBe('—');
    });

    test('given a blank value, when rendered, then the em-dash placeholder is shown', () => {
        // GIVEN an empty or whitespace-only value
        // WHEN it is normalised
        // THEN it is treated as absent
        expect(displayText('')).toBe('—');
        expect(displayText('   ')).toBe('—');
    });
});

describe('displayVenueList', () => {
    test('given a populated list, when rendered, then the names are comma-joined in order', () => {
        // GIVEN the user is assigned to several venues
        // WHEN the list is rendered
        // THEN it becomes one line in document order
        expect(displayVenueList(['Skyline', 'Rooftop'])).toBe('Skyline, Rooftop');
    });

    test('given a list with blank entries, when rendered, then the blanks are dropped', () => {
        // GIVEN unreadable venue names slipped in
        // WHEN the list is rendered
        // THEN only real names remain, trimmed
        expect(displayVenueList(['  Skyline  ', '', '   ', 'Rooftop'])).toBe('Skyline, Rooftop');
    });

    test('given an absent list, when rendered, then the em-dash placeholder is shown', () => {
        expect(displayVenueList(undefined)).toBe('—');
    });

    test('given an empty list, when rendered, then the em-dash placeholder is shown', () => {
        // GIVEN the user has no assigned venues
        // WHEN rendered
        // THEN the row still shows a placeholder rather than nothing
        expect(displayVenueList([])).toBe('—');
    });

    test('given a list of only blank names, when rendered, then the em-dash placeholder is shown', () => {
        expect(displayVenueList(['', '   '])).toBe('—');
    });
});
