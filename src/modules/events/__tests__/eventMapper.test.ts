import {describe, expect, test} from 'vitest';

import {eventToFormValues, formValuesToCreate, formValuesToUpdate} from '@modules/events/utils/eventMapper';
import type {Event, CreateEventInput, UpdateEventInput} from '@/types/firestore';

const mockFirestoreEvent: Event = {
    id: 'evt-test',
    organizationId: 'org-1',
    venueId: 'venue-1',
    name: 'Test Night',
    description: 'A great event',
    startDate: '2026-06-15T20:00:00',
    endDate: '2026-06-16T02:00:00',
    floorMapSnapshotId: null,
    status: 'confirmed',
    category: 'Special Event',
    visibility: 'public',
    capacity: {min: 50, max: 200},
    contactEmail: 'test@example.com',
    contactPhone: '+1234567890',
    externalUrl: 'https://example.com',
    tags: ['VIP', 'Early Bird'],
    coverImageUrl: 'https://example.com/image.jpg',
    createdAt: '2026-01-01T00:00:00',
    updatedAt: '2026-01-01T00:00:00',
};

const mockFormValues = {
    name: 'Test Night',
    venueId: 'venue-1',
    description: 'A great event',
    startDate: '2026-06-15',
    startTime: '20:00',
    capacityMin: 50,
    capacityMax: 200,
    status: 'confirmed',
    category: 'Special Event',
    coverImageUrl: 'https://example.com/image.jpg',
    floorMapId: '',
};

describe('eventMapper', () => {
    describe('eventToFormValues', () => {
        test('converts Event to form values correctly', () => {
            const result = eventToFormValues(mockFirestoreEvent);

            expect(result.name).toBe('Test Night');
            expect(result.venueId).toBe('venue-1');
            expect(result.description).toBe('A great event');
            expect(result.startDate).toBe('2026-06-15');
            expect(result.startTime).toBe('20:00');
            expect(result.status).toBe('confirmed');
            expect(result.category).toBe('Special Event');
            expect(result.capacityMin).toBe(50);
            expect(result.capacityMax).toBe(200);
            expect(result.coverImageUrl).toBe('https://example.com/image.jpg');
            expect(result.floorMapId).toBe('');
        });

        test('handles nullable fields gracefully', () => {
            const eventWithNulls: Event = {
                ...mockFirestoreEvent,
                capacity: undefined,
                coverImageUrl: '',
                description: '',
            };

            const result = eventToFormValues(eventWithNulls);
            expect(result.capacityMin).toBeNull();
            expect(result.capacityMax).toBeNull();
            expect(result.coverImageUrl).toBe('');
        });

        test('splits ISO date strings correctly', () => {
            const event: Event = {
                ...mockFirestoreEvent,
                startDate: '2026-07-04T21:00:00',
                endDate: '2026-07-05T03:00:00',
            };

            const result = eventToFormValues(event);
            expect(result.startDate).toBe('2026-07-04');
            expect(result.startTime).toBe('21:00');
        });

        test('maps floorMapSnapshotId to floorMapId', () => {
            const eventWithFloorMap: Event = {
                ...mockFirestoreEvent,
                floorMapSnapshotId: 'fm-snapshot-1',
            };

            const result = eventToFormValues(eventWithFloorMap);
            expect(result.floorMapId).toBe('fm-snapshot-1');
        });

        test('defaults floorMapId to empty string when snapshotId is null', () => {
            const eventNoFloorMap: Event = {
                ...mockFirestoreEvent,
                floorMapSnapshotId: null,
            };

            const result = eventToFormValues(eventNoFloorMap);
            expect(result.floorMapId).toBe('');
        });
    });

    describe('formValuesToCreate', () => {
        const organizationId = 'org-1';

        test('creates CreateEventInput correctly', () => {
            const result = formValuesToCreate(mockFormValues, organizationId);

            expect(result.organizationId).toBe('org-1');
            expect(result.name).toBe('Test Night');
            expect(result.startDate).toBe('2026-06-15T20:00:00');
            expect(result.endDate).toBe('2026-06-15T23:59:00');
            expect(result.status).toBe('confirmed');
            expect(result.category).toBe('Special Event');
            expect(result.capacity).toEqual({min: 50, max: 200});
        });

        test('handles empty optional fields', () => {
            const minimalValues = {
                name: 'Minimal Event',
                venueId: 'venue-1',
                description: '',
                startDate: '2026-08-01',
                startTime: '20:00',
                capacityMin: null,
                capacityMax: null,
                status: 'draft',
                category: '',
                coverImageUrl: '',
                floorMapId: '',
            };

            const result = formValuesToCreate(minimalValues, organizationId);
            expect(result.status).toBe('draft');
            expect(result.category).toBeUndefined();
            expect(result.capacity).toBeUndefined();
            expect(result.coverImageUrl).toBeUndefined();
        });

        test('trims field values', () => {
            const valuesWithSpaces = {
                ...mockFormValues,
                name: '  Test Event  ',
                description: '  Desc  ',
            };

            const result = formValuesToCreate(valuesWithSpaces, organizationId);
            expect(result.name).toBe('Test Event');
            expect(result.description).toBe('Desc');
        });
    });

    describe('formValuesToUpdate', () => {
        test('creates UpdateEventInput correctly', () => {
            const result = formValuesToUpdate(mockFormValues);

            expect(result.name).toBe('Test Night');
            expect(result.startDate).toBe('2026-06-15T20:00:00');
            expect(result.capacity).toEqual({min: 50, max: 200});
        });

        test('handles null/undefined capacity fields', () => {
            const values = {
                ...mockFormValues,
                capacityMin: null,
                capacityMax: null,
            };

            const result = formValuesToUpdate(values);
            expect(result.capacity).toBeUndefined();
        });


    });
});
