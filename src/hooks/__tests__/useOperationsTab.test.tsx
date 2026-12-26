import {act, renderHook} from '@testing-library/react';
import {configureStore} from '@reduxjs/toolkit';
import type {ReactNode} from 'react';
import {Provider} from 'react-redux';
import {beforeEach, describe, expect, test} from 'vitest';

import {useOperationsTab} from '@/hooks/useOperationsTab';
import {noonToday, openEveryDay} from '@/testing/eventTimes';
import type {Event} from '@/types/firestore';
import reservationsReducer from '@redux/reservations/ReservationsSlice';

const now = noonToday();
const dayFromNow = (days: number) => new Date(now + days * 24 * 3_600_000).toISOString().slice(0, 10);
const party = {id: 'party', startDate: `${dayFromNow(0)}T21:00:00`, endDate: `${dayFromNow(1)}T03:00:00`} as Event;
const nextParty = {id: 'next', startDate: `${dayFromNow(1)}T21:00:00`, endDate: `${dayFromNow(2)}T03:00:00`} as Event;
const hours = {dayToDayBusiness: true, timeZone: 'UTC', serviceHours: openEveryDay('08:00', '16:00')};
const lunch = {venueId: 'v', hours, now, hasDayToDay: true, activeEvent: party as Event | null, cancelledEvent: null as Event | null, isEventLive: false, servicePhase: 'open' as 'before' | 'open' | 'over', hasOpenedSinceEvent: false};

let store: ReturnType<typeof createStore>;

function createStore() {
    return configureStore({reducer: {reservations: reservationsReducer}});
}

function wrapper({children}: {children: ReactNode}) {
    return <Provider store={store}>{children}</Provider>;
}

function renderTab(initial: typeof lunch, plansAhead = false) {
    return renderHook(({mode, held}) => useOperationsTab(mode, {hold: held, plansAhead}), {wrapper, initialProps: {mode: initial, held: false}});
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

    test.each(['before', 'open', 'over'] as const)('offers no event of another day, also when it was picked before, while working hours are %s', (servicePhase) => {
        const {result, rerender} = renderTab({...lunch, servicePhase});
        act(() => result.current.setTab('event'));
        rerender({mode: {...lunch, servicePhase, activeEvent: nextParty}, held: false});

        expect(result.current).toMatchObject({tab: 'day', event: null, showTabs: false, isDayClosed: false});
    });

    test.each([
        ['before opening', {servicePhase: 'before'}],
        ['during working hours', {}],
        ['after working hours', {servicePhase: 'over'}],
        ['when tonight is cancelled', {cancelledEvent: party}],
    ] as const)('a page that plans ahead starts on day to day %s, and opens a later event only by hand', (_when, change) => {
        const mode = {...lunch, ...change, activeEvent: nextParty};
        const {result} = renderTab(mode, true);
        expect(result.current).toMatchObject({tab: 'day', showTabs: true, isDayClosed: false});

        act(() => result.current.setTab('event'));
        expect(result.current).toMatchObject({tab: 'event', event: nextParty});
        expect(renderTab(mode).result.current.tab).toBe('day');
    });

    test('forgets a later event picked by hand on the next working day', () => {
        const farEvent = {...nextParty, startDate: `${dayFromNow(4)}T21:00:00`, endDate: `${dayFromNow(5)}T03:00:00`};
        const {result, rerender} = renderTab({...lunch, activeEvent: farEvent}, true);
        act(() => result.current.setTab('event'));
        rerender({mode: {...lunch, activeEvent: farEvent, now: now + 24 * 3_600_000}, held: false});

        expect(result.current.tab).toBe('day');
    });

    test('shows the next event on any day at a venue without day to day', () => {
        expect(renderTab({...lunch, hasDayToDay: false, activeEvent: nextParty}).result.current).toMatchObject({tab: 'event', event: nextParty});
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
