import {describe, expect, test} from 'vitest';

import {mapFirestoreEventToDisplayData as mapEvent, mapFirestoreEventsToDisplayData as mapEvents} from '@modules/events/utils/eventDisplayMapper';
import {eventTimes} from '@/testing/eventTimes';
import type {Event} from '@/types/firestore';

const mapFirestoreEventToDisplayData = (event: Event, venueName?: string) => mapEvent(event, venueName, {timeZone: 'UTC'}, Date.now());
const mapFirestoreEventsToDisplayData = (events: Event[], names: Record<string, string> = {}) => mapEvents(events, names, {timeZone: 'UTC'}, Date.now());

const mockEvent: Event = {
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
    contactEmail: 'test@example.com',
    contactPhone: '+1234567890',
    externalUrl: 'https://example.com',
    tags: ['VIP', 'Early Bird'],
    coverImageUrl: 'https://example.com/image.jpg',
    createdAt: '2026-01-01T00:00:00',
    updatedAt: '2026-01-01T00:00:00',
};

describe('eventDisplayMapper', () => {
    describe('mapFirestoreEventToDisplayData', () => {
        test('maps Event to EventDisplayData correctly', () => {
            const result = mapFirestoreEventToDisplayData(mockEvent, 'Main Hall');

            expect(result.id).toBe('evt-test');
            expect(result.name).toBe('Test Night');
            expect(result.venue).toBe('Main Hall');
            expect(result.categoryLabel).toBe('Special Event');
            expect(result.status).toBe('confirmed');
            expect(result.date.month).toBe('JUN');
            expect(result.date.day).toBe('15');
            expect(result.date.accent).toBe('blue');
            expect(result.guestsConfirmed).toBe(0);
            expect(result.guestsTotal).toBe(0);
            expect(result.hasFloorMap).toBe(false);
        });

        test.each([[undefined, '0'], [0, '0'], [10, '10'], [12.5, '12.50']])('shows the entry price %s as %s', (entryPrice, shown) => {
            expect(mapFirestoreEventToDisplayData({...mockEvent, entryPrice}).entryPrice).toBe(shown);
        });

        test('uses default venue name when none provided', () => {
            const result = mapFirestoreEventToDisplayData(mockEvent);
            expect(result.venue).toBe('Main Hall');
        });

        test('handles cancelled event status', () => {
            const cancelledEvent: Event = {
                ...mockEvent,
                status: 'cancelled',
            };

            const result = mapFirestoreEventToDisplayData(cancelledEvent);
            expect(result.status).toBe('cancelled');
        });

        test('handles draft event status', () => {
            const draftEvent: Event = {
                ...mockEvent,
                status: 'draft',
            };

            const result = mapFirestoreEventToDisplayData(draftEvent);
            expect(result.status).toBe('draft');
        });

        test('handles completed event status', () => {
            const completedEvent: Event = {
                ...mockEvent,
                status: 'completed',
            };

            const result = mapFirestoreEventToDisplayData(completedEvent);
            expect(result.status).toBe('completed');
        });

        test('handles missing category as empty string', () => {
            const eventNoCategory: Event = {
                ...mockEvent,
                category: undefined,
            };

            const result = mapFirestoreEventToDisplayData(eventNoCategory);
            expect(result.categoryLabel).toBe('');
        });

        test('detects floor map snapshot', () => {
            const eventWithFloorMap: Event = {
                ...mockEvent,
                floorMapSnapshotId: 'snapshot-1',
            };

            const result = mapFirestoreEventToDisplayData(eventWithFloorMap);
            expect(result.hasFloorMap).toBe(true);
        });

        test('is active only while a confirmed event runs, whatever the old switch says', () => {
            expect(mapFirestoreEventToDisplayData({...mockEvent, ...eventTimes(-1), isActive: false})).toMatchObject({isActive: true, isPast: false});
            expect(mapFirestoreEventToDisplayData({...mockEvent, ...eventTimes(-1), status: 'draft', isActive: true}).isActive).toBe(false);
            expect(mapFirestoreEventToDisplayData({...mockEvent, ...eventTimes(5), isActive: true})).toMatchObject({isActive: false, isPast: false});
            expect(mapFirestoreEventToDisplayData({...mockEvent, ...eventTimes(-5)})).toMatchObject({isActive: false, isPast: true});
        });

        test('parses time from ISO strings', () => {
            const result = mapFirestoreEventToDisplayData(mockEvent);
            expect(result.startTime).toBe('20:00');
            expect(result.endTime).toBe('02:00');
        });

        test('creates display dates from event startDate', () => {
            const result = mapFirestoreEventToDisplayData(mockEvent);
            expect(result.dateIso).toBe('2026-06-15');
            expect(result.dateTime).toContain('Jun');
            expect(result.dateTime).toContain('2026');
        });
    });

    describe('mapFirestoreEventsToDisplayData', () => {
        test('maps multiple events', () => {
            const events = [
                mockEvent,
                {...mockEvent, id: 'evt-2', name: 'Second Event'},
            ];

            const results = mapFirestoreEventsToDisplayData(events);
            expect(results).toHaveLength(2);
            expect(results[0].name).toBe('Test Night');
            expect(results[1].name).toBe('Second Event');
        });

        test('returns empty array for empty input', () => {
            const results = mapFirestoreEventsToDisplayData([]);
            expect(results).toHaveLength(0);
        });

        test('uses venueNameMap for venue lookup', () => {
            const venueNameMap = {
                'venue-1': 'VIP Room',
            };

            const results = mapFirestoreEventsToDisplayData([mockEvent], venueNameMap);
            expect(results[0].venue).toBe('VIP Room');
        });
    });
});

test('an event with an old or broken date shows as past, without a time it does not have', () => {
    expect(mapFirestoreEventToDisplayData({...mockEvent, startDate: '24/08/2025'})).toMatchObject({isPast: true, isActive: false, startTime: '', endTime: ''});
    expect(mapFirestoreEventToDisplayData({...mockEvent, startDate: '2026-06-15', endDate: ''})).toMatchObject({dateIso: '2026-06-15', startTime: ''});
    expect(mapFirestoreEventToDisplayData({...mockEvent, startDate: '2026-06-15T'})).toMatchObject({startTime: ''});
});

test('a status this version does not know counts as a draft, so nobody books for it', () => {
    expect(mapFirestoreEventToDisplayData({...mockEvent, status: 'postponed' as Event['status']})).toMatchObject({status: 'draft'});
});
