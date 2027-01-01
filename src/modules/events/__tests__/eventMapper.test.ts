import {describe, expect, test} from 'vitest';

import {eventToFormValues as toFormValues, formValuesToCreate, formValuesToUpdate} from '@modules/events/utils/eventMapper';
import type {Event} from '@/types/firestore';

const eventToFormValues = (event: Event) => toFormValues(event, {timeZone: 'UTC'});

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
    entryPrice: 12.5,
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
    description: 'A great event',
    startDate: '2026-06-15',
    startTime: '20:00',
    endTime: '02:00',
    entryPrice: '12.5',
    status: 'confirmed' as const,
    category: 'Special Event',
    coverImageUrl: 'https://example.com/image.jpg',
    floorMapId: '',
};

describe('eventMapper', () => {
    describe('eventToFormValues', () => {
        test('converts Event to form values correctly', () => {
            const result = eventToFormValues(mockFirestoreEvent);

            expect(result.name).toBe('Test Night');
            expect(result.description).toBe('A great event');
            expect(result.startDate).toBe('2026-06-15');
            expect(result.startTime).toBe('20:00');
            expect(result.endTime).toBe('02:00');
            expect(result.status).toBe('confirmed');
            expect(result.category).toBe('Special Event');
            expect(result.entryPrice).toBe('12.5');
            expect(result.coverImageUrl).toBe('https://example.com/image.jpg');
            expect(result.floorMapId).toBe('');
        });

        test('handles nullable fields gracefully', () => {
            const eventWithNulls: Event = {
                ...mockFirestoreEvent,
                entryPrice: undefined,
                coverImageUrl: '',
                description: '',
            };

            const result = eventToFormValues(eventWithNulls);
            expect(result.entryPrice).toBe('0');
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
            const result = formValuesToCreate(mockFormValues, organizationId, 'venue-1');

            expect(result.organizationId).toBe('org-1');
            expect(result.name).toBe('Test Night');
            expect(result.startDate).toBe('2026-06-15T20:00:00');
            expect(result.endDate).toBe('2026-06-16T02:00:00');
            expect(result.status).toBe('confirmed');
            expect(result.category).toBe('Special Event');
            expect(result.entryPrice).toBe(12.5);
        });

        test('handles empty optional fields', () => {
            const minimalValues = {
                name: 'Minimal Event',
                description: '',
                startDate: '2026-08-01',
                startTime: '20:00',
                endTime: '06:00',
                entryPrice: '0',
                status: 'draft' as const,
                category: '',
                coverImageUrl: '',
                floorMapId: '',
            };

            const result = formValuesToCreate(minimalValues, organizationId, 'venue-1');
            expect(result.status).toBe('draft');
            expect(result.category).toBeUndefined();
            expect(result.entryPrice).toBe(0);
            expect(result.coverImageUrl).toBeUndefined();
        });

        test('keeps an end after the start on the same day', () => {
            const result = formValuesToCreate({...mockFormValues, startTime: '12:00', endTime: '17:30'}, organizationId, 'venue-1');
            expect(result.endDate).toBe('2026-06-15T17:30:00');
        });

        test('a chosen end of 23:59 survives reopening the form', () => {
            const saved = formValuesToCreate({...mockFormValues, endTime: '23:59'}, organizationId, 'venue-1');
            expect(eventToFormValues({...mockFirestoreEvent, ...saved} as Event).endTime).toBe('23:59');
        });

        test('trims field values', () => {
            const valuesWithSpaces = {
                ...mockFormValues,
                name: '  Test Event  ',
                description: '  Desc  ',
            };

            const result = formValuesToCreate(valuesWithSpaces, organizationId, 'venue-1');
            expect(result.name).toBe('Test Event');
            expect(result.description).toBe('Desc');
        });
    });

    describe('formValuesToUpdate', () => {
        test('creates UpdateEventInput correctly', () => {
            const result = formValuesToUpdate(mockFormValues);

            expect(result.name).toBe('Test Night');
            expect(result.startDate).toBe('2026-06-15T20:00:00');
            expect(result.endDate).toBe('2026-06-16T02:00:00');
            expect(result.entryPrice).toBe(12.5);
        });

        test('saves a cleared entry price as 0', () => {
            expect(formValuesToUpdate({...mockFormValues, entryPrice: ''}).entryPrice).toBe(0);
        });
    });
});

describe('events from before some fields existed', () => {
    const old = {...mockFirestoreEvent, description: undefined, startDate: '2026-06-15', endDate: undefined, status: undefined, category: undefined,
        coverImageUrl: undefined, entryPrice: undefined} as unknown as Event;

    test('open in the form with usable values instead of blanks that cannot be saved', () => {
        expect(eventToFormValues(old)).toMatchObject({
            description: '', startDate: '2026-06-15', startTime: '20:00', status: 'draft', category: '', coverImageUrl: '', entryPrice: '0', floorMapId: '',
        });
    });

    test('without any date leave the date to be chosen', () => {
        expect(eventToFormValues({...old, startDate: undefined as unknown as string})).toMatchObject({startDate: '', startTime: '20:00', endTime: ''});
    });

    test('are saved as a draft in the evening when neither was chosen', () => {
        const saved = formValuesToUpdate({...mockFormValues, startTime: '', endTime: '23:00', status: undefined, description: undefined} as unknown as Parameters<typeof formValuesToUpdate>[0]);

        expect(saved).toMatchObject({startDate: '2026-06-15T20:00:00', endDate: '2026-06-15T23:00:00', status: 'draft', description: ''});
    });
});
