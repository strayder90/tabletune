import {useCallback, useEffect, useMemo, useState} from 'react';

import type {ReservationMode} from '@/hooks/useReservationMode';
import {useAppDispatch, useAppSelector} from '@redux/hooks';
import {setOperationsTab, type OperationsTab} from '@redux/reservations/ReservationsSlice';
import {selectOperationsTab} from '@redux/reservations/reservationsSelectors';
import type {Event} from '@/types/firestore';
import {isEventOnWorkDay} from '@/utils/operations';
import {getCurrentWorkDate} from '@/utils/venue-time';

type OperationsMode = Pick<ReservationMode, 'venueId' | 'hours' | 'now' | 'hasDayToDay' | 'activeEvent' | 'cancelledEvent' | 'isEventLive' | 'servicePhase' | 'hasOpenedSinceEvent'>;

/**
 * Which half of a venue's day a page shows: day to day or the event.
 *
 * The clock picks it: day to day while the venue is open, the event while it is closed or once the event starts. A tab someone picks by hand stays, on every page, until the clock next moves from one to the other.
 * Beside day to day there is only an event of the same working day; on other days there is nothing to switch to.
 * With `plansAhead` people can also switch to a later event by hand, for its waiting list. The clock never picks that one.
 * When tonight's event is cancelled, day to day simply goes on and there is no event to switch to.
 *
 * `hold` keeps the current half on screen while a dialog is open, so a booking is never pulled away at the start of an event.
 */
export function useOperationsTab(mode: OperationsMode, {hold = false, plansAhead = false}: {hold?: boolean; plansAhead?: boolean} = {}) {
    const {venueId, hours, now, hasDayToDay, isEventLive, servicePhase, hasOpenedSinceEvent} = mode;
    const ofToday = (event: Event | null) => event && (!hasDayToDay || isEventOnWorkDay(event, hours, now)) ? event : null;
    const eventToday = ofToday(mode.activeEvent);
    const activeEvent = plansAhead ? mode.activeEvent : eventToday;
    const cancelledEvent = ofToday(mode.cancelledEvent);
    const dispatch = useAppDispatch();
    const choice = useAppSelector(selectOperationsTab);

    const isClosed = servicePhase !== 'open';
    const eventTakesOver = eventToday !== null && cancelledEvent === null && (isClosed || (isEventLive && !hasOpenedSinceEvent));
    const byClock: OperationsTab = !hasDayToDay || eventTakesOver ? 'event' : 'day';
    // The event or the day is part of it, so that a later event someone looked at is not still selected on the next days.
    const phase = `${venueId ?? ''}:${eventToday?.id ?? getCurrentWorkDate(hours, now)}:${byClock}${isEventLive ? ':live' : ''}${cancelledEvent ? ':cancelled' : ''}`;
    const showTabs = hasDayToDay && (activeEvent !== null || cancelledEvent !== null);
    const current: OperationsTab = showTabs && activeEvent !== null && choice?.phase === phase ? choice.tab : byClock;

    const [held, setHeld] = useState({tab: current, activeEvent});

    useEffect(() => {
        if (!hold) setHeld({tab: current, activeEvent});
    }, [hold, current, activeEvent]);

    const setTab = useCallback((tab: OperationsTab) => {
        dispatch(setOperationsTab({phase, tab}));
    }, [dispatch, phase]);

    const tab = hold ? held.tab : current;
    const event = hold ? held.activeEvent : activeEvent;
    const isDayClosed = byClock === 'event' && hasDayToDay && isClosed;

    return useMemo(() => ({
        tab,
        /** The event the event half shows. */
        event,
        setTab,
        showTabs,
        /** The venue is closed for day to day while there is an event to show instead. */
        isDayClosed,
        /** Tonight's event, when it was called off. */
        cancelledEvent: hasDayToDay ? cancelledEvent : null,
    }), [tab, event, setTab, showTabs, isDayClosed, hasDayToDay, cancelledEvent]);
}
