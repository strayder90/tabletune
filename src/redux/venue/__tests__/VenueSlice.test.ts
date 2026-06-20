import {describe, expect, test} from 'vitest';

import VenueReducer, {selectVenue, clearVenue} from '@redux/venue/VenueSlice';
import {selectSelectedVenueId} from '@redux/venue/venueSelectors';
import type {VenueState} from '@redux/venue/types';
import type {RootState} from '@redux/store';
import {store} from '@redux/store';

describe('VenueSlice', () => {
    const initialState: VenueState = {
        selectedVenueId: null,
        hasVenues: null,
    };

    test('has correct initial state', () => {
        const state = VenueReducer(undefined, {type: 'unknown'});
        expect(state).toEqual(initialState);
    });

    test('selectVenue action sets selectedVenueId', () => {
        const state = VenueReducer(initialState, selectVenue('venue-123'));
        expect(state.selectedVenueId).toBe('venue-123');
    });

    test('clearVenue action resets selectedVenueId to null', () => {
        const stateWithVenue: VenueState = {selectedVenueId: 'venue-123', hasVenues: null};
        const state = VenueReducer(stateWithVenue, clearVenue());
        expect(state.selectedVenueId).toBeNull();
    });

    test('selectSelectedVenueId returns correct value', () => {
        const state = {
            venue: {selectedVenueId: 'venue-456'},
        } as RootState;

        const result = selectSelectedVenueId(state);
        expect(result).toBe('venue-456');
    });

    test('selectSelectedVenueId returns null when not set', () => {
        const state = {
            venue: {selectedVenueId: null},
        } as RootState;

        const result = selectSelectedVenueId(state);
        expect(result).toBeNull();
    });

    test('Redux DevTools shows venue.selectedVenueId = null on startup', () => {
        const state = store.getState();
        expect(state.venue.selectedVenueId).toBeNull();
    });

    test('Redux DevTools shows venue.selectedVenueId set after selectVenue', () => {
        store.dispatch(selectVenue('test-venue-id'));
        const state = store.getState();
        expect(state.venue.selectedVenueId).toBe('test-venue-id');

        // Cleanup
        store.dispatch(clearVenue());
    });
});
