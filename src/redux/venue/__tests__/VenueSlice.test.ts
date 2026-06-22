import {describe, expect, test} from 'vitest';

import VenueReducer, {completeStep, selectVenue, clearVenue, setCompletedSteps, setHasVenues} from '@redux/venue/VenueSlice';
import {selectCompletedSteps, selectIsOnboardingComplete, selectSelectedVenueId} from '@redux/venue/venueSelectors';
import type {VenueState} from '@redux/venue/types';
import type {RootState} from '@redux/store';
import {store} from '@redux/store';

describe('VenueSlice', () => {
    const initialState: VenueState = {
        selectedVenueId: null,
        hasVenues: null,
        completedSteps: [],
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
        const stateWithVenue: VenueState = {selectedVenueId: 'venue-123', hasVenues: null, completedSteps: []};
        const state = VenueReducer(stateWithVenue, clearVenue());
        expect(state.selectedVenueId).toBeNull();
    });

    test('selectSelectedVenueId returns correct value', () => {
        const state = {
            venue: {selectedVenueId: 'venue-456', hasVenues: null, completedSteps: []},
        } as RootState;

        const result = selectSelectedVenueId(state);
        expect(result).toBe('venue-456');
    });

    test('selectSelectedVenueId returns null when not set', () => {
        const state = {
            venue: {selectedVenueId: null, hasVenues: null, completedSteps: []},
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

    // ── Onboarding step tracking ──

    test('completeStep adds step number to completedSteps', () => {
        const state = VenueReducer(initialState, completeStep(1));
        expect(state.completedSteps).toEqual([1]);
    });

    test('completeStep does not duplicate steps', () => {
        const state = VenueReducer({...initialState, completedSteps: [1]}, completeStep(1));
        expect(state.completedSteps).toEqual([1]);
    });

    test('setCompletedSteps replaces completedSteps', () => {
        const state = VenueReducer(initialState, setCompletedSteps([1, 2, 3]));
        expect(state.completedSteps).toEqual([1, 2, 3]);
    });

    test('selectCompletedSteps returns current steps', () => {
        const state = {
            venue: {selectedVenueId: null, hasVenues: null, completedSteps: [1, 2]},
        } as RootState;

        expect(selectCompletedSteps(state)).toEqual([1, 2]);
    });

    test('selectIsOnboardingComplete is false with < 4 steps', () => {
        const state = {
            venue: {selectedVenueId: null, hasVenues: null, completedSteps: [1, 2, 3]},
        } as RootState;

        expect(selectIsOnboardingComplete(state)).toBe(false);
    });

    test('selectIsOnboardingComplete is true with 4 steps', () => {
        const state = {
            venue: {selectedVenueId: null, hasVenues: null, completedSteps: [1, 2, 3, 4]},
        } as RootState;

        expect(selectIsOnboardingComplete(state)).toBe(true);
    });

    test('setHasVenues auto-completes all steps for existing users', () => {
        const state = VenueReducer(initialState, setHasVenues(true));
        expect(state.hasVenues).toBe(true);
        expect(state.completedSteps).toEqual([1, 2, 3, 4]);
    });

    test('setHasVenues does not auto-complete when steps already exist', () => {
        const state = VenueReducer({...initialState, completedSteps: [1]}, setHasVenues(true));
        expect(state.hasVenues).toBe(true);
        expect(state.completedSteps).toEqual([1]); // unchanged
    });

    test('setHasVenues(false) does not auto-complete', () => {
        const state = VenueReducer(initialState, setHasVenues(false));
        expect(state.hasVenues).toBe(false);
        expect(state.completedSteps).toEqual([]);
    });

    test('setHasVenues(false) resets completedSteps when steps exist', () => {
        const state = VenueReducer({...initialState, completedSteps: [1]}, setHasVenues(false));
        expect(state.hasVenues).toBe(false);
        expect(state.completedSteps).toEqual([]);
    });

    test('setHasVenues(false) resets all 4 steps', () => {
        const state = VenueReducer({...initialState, completedSteps: [1, 2, 3, 4]}, setHasVenues(false));
        expect(state.hasVenues).toBe(false);
        expect(state.completedSteps).toEqual([]);
    });
});
