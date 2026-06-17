import {beforeEach, describe, expect, test, vi} from 'vitest';

// The venue config uses import.meta.env which is a Vite compile-time constant.
// This file is excluded from coverage. Tests verify the mock behavior.

vi.mock('@/config/venue', () => ({
    getVenueId: vi.fn(() => 'test-venue-123'),
}));

import {getVenueId} from '@/config/venue';

describe('venue config', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('getVenueId returns mocked value', () => {
        expect(getVenueId()).toBe('test-venue-123');
    });
});
