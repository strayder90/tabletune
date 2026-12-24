import {act, renderHook} from '@testing-library/react';
import {configureStore} from '@reduxjs/toolkit';
import type {ReactNode} from 'react';
import {Provider} from 'react-redux';
import {beforeEach, describe, expect, test} from 'vitest';

import {useOperationsTab} from '@/hooks/useOperationsTab';
import type {Event} from '@/types/firestore';
import reservationsReducer from '@redux/reservations/ReservationsSlice';

const party = {id: 'party'} as Event;
const lunch = {venueId: 'v', hasDayToDay: true, activeEvent: party as Event | null, cancelledEvent: null as Event | null, isEventLive: false, servicePhase: 'open' as 'before' | 'open' | 'over', hasOpenedSinceEvent: false};

let store: ReturnType<typeof createStore>;

function createStore() {
    return configureStore({reducer: {reservations: reservationsReducer}});
}

function wrapper({children}: {children: ReactNode}) {
    return <Provider store={store}>{children}</Provider>;
}

function renderTab(initial: typeof lunch, hold = false) {
    return renderHook(({mode, held}) => useOperationsTab(mode, held), {wrapper, initialProps: {mode: initial, held: hold}});
}

describe('useOperationsTab', () => {
    beforeEach(() => {
        store = createStore();
    });

    test.each([
        ['during working hours', {}, 'day', false],
        ['before opening', {servicePhase: 'before'}, 'event', true],
        ['after working hours', {servicePhase: 'over'}, 'event', true],
        ['when the event starts during working hours', {isEventLive: true}, 'event', false],
        ['when the venue opens while the event of last night still runs', {isEventLive: true, hasOpenedSinceEvent: true}, 'day', false],
        ['while the event of last night runs before opening', {isEventLive: true, servicePhase: 'before'}, 'event', true],
    ] as const)('%s it shows the right half', (_when, change, tab, isDayClosed) => {
        expect(renderTab({...lunch, ...change}).result.current).toMatchObject({tab, isDayClosed, showTabs: true});
    });

    test('shows no tabs without a second half', () => {
        expect(renderTab({...lunch, hasDayToDay: false}).result.current).toMatchObject({tab: 'event', showTabs: false});
        expect(renderTab({...lunch, activeEvent: null, servicePhase: 'over'}).result.current).toMatchObject({tab: 'day', showTabs: false, isDayClosed: false});
    });

    test('keeps a tab picked by hand on every page until the clock moves on', () => {
        const {result, rerender} = renderTab(lunch);
        act(() => result.current.setTab('event'));
        expect(result.current.tab).toBe('event');
        expect(renderTab(lunch).result.current.tab).toBe('event');

        act(() => result.current.setTab('day'));
        rerender({mode: {...lunch, isEventLive: true}, held: false});
        expect(result.current.tab).toBe('event');
    });

    test('switches to the event at closing and back at opening, and keeps no tab picked in between', () => {
        const {result, rerender} = renderTab(lunch);
        rerender({mode: {...lunch, servicePhase: 'before'}, held: false});
        expect(result.current.tab).toBe('event');
        act(() => result.current.setTab('event'));

        rerender({mode: lunch, held: false});
        expect(result.current.tab).toBe('day');
    });

    test.each(['before', 'open', 'over'] as const)('stays on day to day when tonight is cancelled and working hours are %s', (servicePhase) => {
        const {result, rerender} = renderTab(lunch);
        act(() => result.current.setTab('event'));
        rerender({mode: {...lunch, activeEvent: null, cancelledEvent: party, servicePhase}, held: false});

        expect(result.current).toMatchObject({tab: 'day', showTabs: true, isDayClosed: false, cancelledEvent: party});
    });

    test('goes back to day to day after closing, until the event starts', () => {
        const evening = {...lunch, servicePhase: 'over' as const};
        const {result, rerender} = renderTab(evening);
        act(() => result.current.setTab('day'));
        expect(result.current.tab).toBe('day');

        rerender({mode: {...evening, isEventLive: true}, held: false});
        expect(result.current.tab).toBe('event');
        act(() => result.current.setTab('day'));
        expect(result.current.tab).toBe('day');
    });

    test('still opens the next event by hand when tonight is cancelled', () => {
        const next = {id: 'next'} as Event;
        const {result} = renderTab({...lunch, activeEvent: next, cancelledEvent: party, servicePhase: 'over'});
        expect(result.current.tab).toBe('day');
        act(() => result.current.setTab('event'));
        expect(result.current).toMatchObject({tab: 'event', event: next});
    });

    test('lets an open booking finish before it switches to the event', () => {
        const {result, rerender} = renderTab(lunch);
        rerender({mode: lunch, held: true});
        rerender({mode: {...lunch, isEventLive: true}, held: true});
        expect(result.current.tab).toBe('day');

        rerender({mode: {...lunch, isEventLive: true}, held: false});
        expect(result.current.tab).toBe('event');
    });
});
