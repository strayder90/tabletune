import {describe, expect, test} from 'vitest';
import {renderHook} from '@testing-library/react';

import {useTableStatusMap} from '../useTableStatusMap';
import type {Reservation} from '@/types/firestore';

const makeReservation = (overrides: Partial<Reservation> = {}): Reservation => ({
    id: 'res-1',
    organizationId: 'org-1',
    venueId: 'venue-1',
    eventId: 'event-1',
    guestId: 'guest-1',
    tableId: 'table-1',
    status: 'pending',
    guestsCount: 2,
    deposit: 0,
    depositCurrency: 'USD',
    notes: '',
    date: '2026-07-18',
    time: '20:00',
    tag: null,
    reservedBy: 'user-1',
    createdAt: '2026-07-18T20:00:00Z',
    updatedAt: '2026-07-18T20:00:00Z',
    createdBy: 'user-1',
    ...overrides,
});

describe('useTableStatusMap', () => {
    test('returns empty object for undefined', () => {
        const {result} = renderHook(() => useTableStatusMap(undefined));
        expect(result.current).toEqual({});
    });

    test('returns empty object for empty array', () => {
        const {result} = renderHook(() => useTableStatusMap([]));
        expect(result.current).toEqual({});
    });

    test('derives correct status for pending reservation', () => {
        const reservations = [makeReservation({tableId: 't1', status: 'pending'})];
        const {result} = renderHook(() => useTableStatusMap(reservations));
        expect(result.current).toEqual({t1: 'reserved'});
    });

    test('derives correct status for checked_in reservation', () => {
        const reservations = [makeReservation({tableId: 't1', status: 'checked_in'})];
        const {result} = renderHook(() => useTableStatusMap(reservations));
        expect(result.current).toEqual({t1: 'occupied'});
    });

    test('derives correct status for confirmed reservation', () => {
        const reservations = [makeReservation({tableId: 't1', status: 'confirmed'})];
        const {result} = renderHook(() => useTableStatusMap(reservations));
        expect(result.current).toEqual({t1: 'reserved'});
    });

    test('derives reserved for waiting reservation', () => {
        const reservations = [makeReservation({tableId: 't1', status: 'waiting'})];
        const {result} = renderHook(() => useTableStatusMap(reservations));
        expect(result.current).toEqual({t1: 'reserved'});
    });

    test('keeps occupied when a later reservation is only confirmed (upgrade-only)', () => {
        const reservations = [
            makeReservation({tableId: 't1', status: 'arrived'}),
            makeReservation({tableId: 't1', status: 'confirmed'}),
        ];
        const {result} = renderHook(() => useTableStatusMap(reservations));
        expect(result.current).toEqual({t1: 'occupied'});
    });

    test('does not downgrade to free via a later cancelled reservation', () => {
        const reservations = [
            makeReservation({tableId: 't1', status: 'confirmed'}),
            makeReservation({tableId: 't1', status: 'cancelled'}),
        ];
        const {result} = renderHook(() => useTableStatusMap(reservations));
        expect(result.current).toEqual({t1: 'reserved'});
    });

    test('ignores cancelled and completed reservations', () => {
        const reservations = [
            makeReservation({tableId: 't1', status: 'cancelled'}),
            makeReservation({tableId: 't2', status: 'completed'}),
            makeReservation({tableId: 't3', status: 'no_show'}),
        ];
        const {result} = renderHook(() => useTableStatusMap(reservations));
        expect(result.current).toEqual({});
    });

    test('handles multiple tables with different statuses', () => {
        const reservations = [
            makeReservation({tableId: 't1', status: 'pending'}),
            makeReservation({tableId: 't2', status: 'checked_in'}),
            makeReservation({tableId: 't3', status: 'confirmed'}),
        ];
        const {result} = renderHook(() => useTableStatusMap(reservations));
        expect(result.current).toEqual({t1: 'reserved', t2: 'occupied', t3: 'reserved'});
    });

    test('returns stable reference when reservations unchanged', () => {
        const reservations = [makeReservation({tableId: 't1'})];
        const {result, rerender} = renderHook(() => useTableStatusMap(reservations));
        const first = result.current;
        rerender();
        expect(result.current).toBe(first);
    });
});
