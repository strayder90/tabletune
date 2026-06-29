import {describe, expect, test} from 'vitest';
import {renderHook} from '@testing-library/react';

import {useVenueSettings} from '@modules/venueSettings/hooks/useVenueSettings';

describe('useVenueSettings', () => {
    test('returns an empty object', () => {
        const {result} = renderHook(() => useVenueSettings());

        expect(result.current).toEqual({});
    });
});
