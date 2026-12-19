import {describe, expect, test} from 'vitest';
import {configureStore} from '@reduxjs/toolkit';

import eventsReducer, {setEventTab} from '@redux/events/EventsSlice';
import {selectEventTab} from '@redux/events/eventsSelectors';

describe('events slice', () => {
    test('defaults to Active and stores the selected tab', () => {
        const store = configureStore({reducer: {events: eventsReducer}});

        expect(selectEventTab(store.getState())).toBe('active');
        store.dispatch(setEventTab('upcoming'));
        expect(selectEventTab(store.getState())).toBe('upcoming');
        store.dispatch(setEventTab('past'));
        expect(selectEventTab(store.getState())).toBe('past');
    });
});
