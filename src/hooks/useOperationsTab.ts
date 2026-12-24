import {useCallback, useEffect, useState} from 'react';

import type {ReservationMode} from '@/hooks/useReservationMode';
import {useAppDispatch, useAppSelector} from '@redux/hooks';
import {setOperationsTab, type OperationsTab} from '@redux/reservations/ReservationsSlice';
import {selectOperationsTab} from '@redux/reservations/reservationsSelectors';

type OperationsMode = Pick<ReservationMode, 'venueId' | 'hasDayToDay' | 'activeEvent' | 'cancelledEvent' | 'isEventLive' | 'servicePhase'>;

/**
 * Which half of a venue's day a page shows: day to day or the event.
 *
 * The clock picks it. A tab someone picks by hand stays, on every page, until the clock next moves from one to the other.
 * When tonight's event is cancelled, day to day simply goes on and there is no event to switch to.
 *
 * `hold` keeps the current half on screen while a dialog is open, so a booking is never pulled away at the start of an event.
 */
export function useOperationsTab(mode: OperationsMode, hold: boolean = false) {
    const {venueId, hasDayToDay, activeEvent, cancelledEvent, isEventLive, servicePhase} = mode;
    const dispatch = useAppDispatch();
    const choice = useAppSelector(selectOperationsTab);

    const eventTakesOver = activeEvent !== null && cancelledEvent === null && (isEventLive || servicePhase === 'over');
    const byClock: OperationsTab = !hasDayToDay || eventTakesOver ? 'event' : 'day';
    const phase = `${venueId ?? ''}:${byClock}${isEventLive ? ':live' : ''}${cancelledEvent ? ':cancelled' : ''}`;
    const showTabs = hasDayToDay && (activeEvent !== null || cancelledEvent !== null);
    const current: OperationsTab = showTabs && activeEvent !== null && choice?.phase === phase ? choice.tab : byClock;

    const [held, setHeld] = useState({tab: current, activeEvent});

    useEffect(() => {
        if (!hold) setHeld({tab: current, activeEvent});
    }, [hold, current, activeEvent]);

    const setTab = useCallback((tab: OperationsTab) => {
        dispatch(setOperationsTab({phase, tab}));
    }, [dispatch, phase]);

    return {
        tab: hold ? held.tab : current,
        /** The event the event half shows. */
        event: hold ? held.activeEvent : activeEvent,
        setTab,
        showTabs,
        /** Today's working hours are over while there is an event to show instead. */
        isDayClosed: byClock === 'event' && hasDayToDay && (servicePhase === 'over' || (isEventLive && servicePhase === 'before')),
        /** Tonight's event, when it was called off. */
        cancelledEvent: hasDayToDay ? cancelledEvent : null,
    };
}
