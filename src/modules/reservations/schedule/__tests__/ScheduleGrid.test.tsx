import {fireEvent, render, screen} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import ScheduleGrid from '@modules/reservations/schedule/components/ScheduleGrid';
import type {ScheduleBooking} from '@modules/reservations/schedule/types';

const mocks = vi.hoisted(() => ({visibleHeight: 0}));

vi.mock('@modules/floorEditor/hooks/useContainerSize', () => ({
    useContainerSize: () => ({width: 800, height: mocks.visibleHeight, ref: () => {}}),
}));

const booking: ScheduleBooking = {
    id: 'b', guestName: 'Ada Lee', guestsCount: 2, tableId: 't', startsAt: 0,
    endsAt: 90 * 60_000, status: 'confirmed', editable: true,
};
const tables = [{id: 't', label: 'T1', capacity: 4}, {id: 't2', label: 'T2', capacity: 2}];

describe('ScheduleGrid', () => {
    beforeEach(() => {
        mocks.visibleHeight = 0;
    });

    test('keeps the scrollable grid keyboard accessible without visible scrollbars', () => {
        render(<ScheduleGrid tables={tables} bookings={[booking]} windowStart={0} windowEnd={120 * 60_000}
            timeZone='UTC' now={NaN} intervalMinutes={30} onEdit={vi.fn()} onMove={vi.fn()} />);
        const area = screen.getByRole('region', {name: 'Reservation schedule grid'});

        expect(area).toHaveAttribute('tabindex', '0');
        expect(window.getComputedStyle(area).overflow).toBe('auto');
        expect(window.getComputedStyle(area).scrollbarWidth).toBe('none');
        area.focus();
        expect(area).toHaveFocus();
    });

    test('shows a booking of the other business without opening it', () => {
        render(<ScheduleGrid tables={tables} bookings={[{...booking, editable: false, bookedFor: 'Neon Night'}]} windowStart={0} windowEnd={120 * 60_000}
            timeZone='UTC' now={NaN} intervalMinutes={30} onEdit={vi.fn()} onMove={vi.fn()} />);

        expect(screen.getByRole('group', {name: 'Ada Lee, 2 guests, 00:00, Neon Night'})).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /Ada Lee/})).not.toBeInTheDocument();
    });

    test('opens a booking of the other business that may be adjusted, and moves it to another table at its own time', () => {
        vi.stubGlobal('DragEvent', MouseEvent);
        const onEdit = vi.fn();
        const onMove = vi.fn();
        try {
            // It started before the hours that are shown.
            render(<ScheduleGrid tables={tables} bookings={[{...booking, startsAt: -60 * 60_000, arrivalOnly: true, bookedFor: 'Day to day'}]} windowStart={0} windowEnd={120 * 60_000}
                timeZone='UTC' now={NaN} intervalMinutes={30} onEdit={onEdit} onMove={onMove} />);

            const card = screen.getByRole('button', {name: /Ada Lee.*Day to day/});
            fireEvent.click(card);
            expect(onEdit).toHaveBeenCalledWith('b');

            fireEvent.dragStart(card, {clientY: 0, dataTransfer: {setData: vi.fn(), effectAllowed: 'move'}});
            fireEvent.drop(screen.getByRole('group', {name: 'T2 schedule'}), {clientY: 45});
            expect(onMove).toHaveBeenCalledWith({id: 'b', tableId: 't2', startsAt: -60 * 60_000, endsAt: booking.endsAt, arrivalOnly: true});
        } finally {
            vi.unstubAllGlobals();
        }
    });

    test('sorts table columns naturally and keeps bookings with their table', () => {
        render(<ScheduleGrid tables={[{id: 't10', label: 'T10', capacity: 4}, {id: 't42', label: 'T42', capacity: 4},
            {id: 't2', label: 'T2', capacity: 4}, {id: 't', label: 'T1', capacity: 4}, {id: 'unnamed', label: '', capacity: 4}]}
            bookings={[booking]} windowStart={0} windowEnd={120 * 60_000} timeZone='UTC' now={NaN} intervalMinutes={30}
            onEdit={vi.fn()} onMove={vi.fn()} />);

        expect(screen.getAllByRole('group').map((group) => group.getAttribute('aria-label')))
            .toEqual(['T1 schedule', 'T2 schedule', 'T10 schedule', 'T42 schedule', ' schedule']);
        expect(screen.getByRole('group', {name: 'T1 schedule'})).toContainElement(screen.getByRole('button', {name: /Ada Lee/}));
    });

    test('pans empty space with the mouse in both axes while leaving touch and booking clicks alone', () => {
        class TestPointerEvent extends MouseEvent {
            pointerId: number;
            pointerType: string;

            constructor(type: string, init: PointerEventInit = {}) {
                super(type, init);
                this.pointerId = init.pointerId ?? 1;
                this.pointerType = init.pointerType ?? 'mouse';
            }
        }

        vi.stubGlobal('PointerEvent', TestPointerEvent);
        const onEdit = vi.fn();

        try {
            render(<ScheduleGrid tables={tables} bookings={[booking]} windowStart={0} windowEnd={120 * 60_000}
                timeZone='UTC' now={NaN} intervalMinutes={30} onEdit={onEdit} onMove={vi.fn()} />);
            const surface = screen.getByRole('group', {name: 'T1 schedule'});
            const area = surface.parentElement!.parentElement!;
            const card = screen.getByRole('button', {name: /Ada Lee/});
            const capture = vi.fn();
            const release = vi.fn();

            Object.assign(area, {setPointerCapture: capture, hasPointerCapture: () => true, releasePointerCapture: release});
            area.scrollLeft = 100;
            area.scrollTop = 200;
            fireEvent.pointerDown(surface, {pointerType: 'mouse', button: 0, pointerId: 1, clientX: 50, clientY: 60});
            expect(capture).toHaveBeenCalledWith(1);
            expect(window.getComputedStyle(area).cursor).toBe('grabbing');
            fireEvent.pointerMove(area, {pointerId: 1, clientX: 80, clientY: 110});
            expect([area.scrollLeft, area.scrollTop]).toEqual([70, 150]);
            fireEvent.pointerUp(area, {pointerId: 1});
            expect(release).toHaveBeenCalledWith(1);
            fireEvent.pointerMove(area, {pointerId: 1, clientX: 100, clientY: 150});
            expect([area.scrollLeft, area.scrollTop]).toEqual([70, 150]);
            fireEvent.pointerDown(surface, {pointerType: 'touch', pointerId: 2, clientX: 0, clientY: 0});
            fireEvent.pointerDown(card, {pointerType: 'mouse', button: 0, pointerId: 3});
            expect(capture).toHaveBeenCalledTimes(1);
            fireEvent.click(card);
            expect(onEdit).toHaveBeenCalledWith('b');
        } finally {
            vi.unstubAllGlobals();
        }
    });

    test('highlights all matching blocks and scrolls to the earliest visible match', () => {
        const scroll = vi.fn();
        const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');

        Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {configurable: true, value: scroll});

        try {
            const props = {tables, bookings: [booking, {...booking, id: 'later', guestName: 'Ben', tableId: 't2', startsAt: 30 * 60_000}],
                windowStart: 0, windowEnd: 120 * 60_000, timeZone: 'UTC', now: NaN, intervalMinutes: 30,
                onEdit: vi.fn(), onMove: vi.fn()};
            const {rerender} = render(<ScheduleGrid {...props} matchedIds={new Set(['b', 'later'])} />);

            expect(scroll).toHaveBeenCalledTimes(1);
            expect(scroll.mock.instances[0]).toBe(screen.getByRole('button', {name: /Ada Lee/}));
            expect(window.getComputedStyle(screen.getByRole('button', {name: /Ada Lee/})).borderWidth).toBe('2px');
            expect(window.getComputedStyle(screen.getByRole('button', {name: /Ben/})).borderWidth).toBe('2px');
            rerender(<ScheduleGrid {...props} matchedIds={new Set()} />);
            expect(window.getComputedStyle(screen.getByRole('button', {name: /Ada Lee/})).borderWidth).toBe('1px');
        } finally {
            if (original) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', original);
            else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
        }
    });

    test('uses the floor status colors regardless of tags or party size', () => {
        render(<ScheduleGrid tables={tables} bookings={[
            {...booking, tag: 'VIP', guestsCount: 8},
            {...booking, id: 'occupied', guestName: 'Ben', tableId: 't2', status: 'checked_in'},
        ]} windowStart={0} windowEnd={120 * 60_000} timeZone='UTC' now={NaN} intervalMinutes={30}
            onEdit={vi.fn()} onMove={vi.fn()} />);

        expect(screen.getByRole('button', {name: /Ada Lee/})).toHaveStyle({backgroundColor: 'rgba(59, 130, 246, 0.19)'});
        expect(screen.getByRole('button', {name: /Ben/})).toHaveStyle({backgroundColor: 'rgba(255, 152, 0, 0.32)'});
    });

    test('renders dynamic tables, time and editable bookings', () => {
        const onEdit = vi.fn();
        render(<ScheduleGrid tables={tables} bookings={[booking]} windowStart={0} windowEnd={120 * 60_000}
            timeZone='UTC' now={30 * 60_000} intervalMinutes={30} onEdit={onEdit} onMove={vi.fn()} />);
        expect(screen.getByText('T1')).toBeInTheDocument();
        expect(screen.getByText('T2')).toBeInTheDocument();
        expect(screen.getAllByText('00:30')).toHaveLength(2);
        fireEvent.click(screen.getByRole('button', {name: /Ada Lee/}));
        expect(onEdit).toHaveBeenCalledWith('b');
    });

    test('layers sticky table headers above the current-time line', () => {
        render(<ScheduleGrid tables={tables} bookings={[]} windowStart={0} windowEnd={120 * 60_000}
            timeZone='UTC' now={30 * 60_000} intervalMinutes={30} onEdit={vi.fn()} onMove={vi.fn()} />);
        const header = screen.getByText('T1').parentElement!.parentElement!;
        const timeLine = screen.getAllByText('00:30')[1]!.parentElement!.parentElement!;

        expect(Number(window.getComputedStyle(header).zIndex)).toBeGreaterThan(Number(window.getComputedStyle(timeLine).zIndex));
    });

    test('does not make read-only bookings draggable or show an out-of-range indicator', () => {
        render(<ScheduleGrid tables={tables} bookings={[{...booking, editable: false}]} windowStart={0}
            windowEnd={120 * 60_000} timeZone='UTC' now={NaN} intervalMinutes={30} onEdit={vi.fn()} onMove={vi.fn()} />);
        expect(screen.getByRole('button', {name: /Ada Lee/})).toHaveAttribute('draggable', 'false');
        expect(screen.getAllByText('00:30')).toHaveLength(1);
    });

    test('scrolls to the current time once without interrupting manual scrolling', () => {
        const props = {tables, bookings: [booking], windowStart: 0, windowEnd: 180 * 60_000,
            timeZone: 'UTC', intervalMinutes: 30, onEdit: vi.fn(), onMove: vi.fn()};
        const {rerender} = render(<ScheduleGrid {...props} now={30 * 60_000} />);
        const scrollArea = screen.getByRole('group', {name: 'T1 schedule'}).parentElement!.parentElement!;
        expect(scrollArea.scrollTop).toBeGreaterThan(0);
        scrollArea.scrollTop = 10;
        rerender(<ScheduleGrid {...props} now={31 * 60_000} />);
        expect(scrollArea.scrollTop).toBe(10);
    });

    test('moves a booking to another table and snaps its start time', () => {
        vi.stubGlobal('DragEvent', MouseEvent);
        const onMove = vi.fn();
        render(<ScheduleGrid tables={tables} bookings={[booking]} windowStart={0} windowEnd={180 * 60_000}
            timeZone='UTC' now={NaN} intervalMinutes={30} onEdit={vi.fn()} onMove={onMove} />);
        fireEvent.dragStart(screen.getByRole('button', {name: /Ada Lee/}), {
            clientY: 0, dataTransfer: {setData: vi.fn(), effectAllowed: 'move'},
        });
        fireEvent.drop(screen.getByRole('group', {name: 'T2 schedule'}), {clientY: 45});
        expect(onMove).toHaveBeenCalledWith({id: 'b', tableId: 't2', startsAt: 30 * 60_000, endsAt: 120 * 60_000});
        vi.unstubAllGlobals();
    });

    test.each([
        // 64 pixels of the height are the row with the tables.
        ['fills the height with a short event', 2, 424, 360],
        ['keeps a long day readable and scrolls', 10, 424, 900],
    ])('%s, and a drag still lands on the time under the mouse', (_what, hours, visibleHeight, expected) => {
        vi.stubGlobal('DragEvent', MouseEvent);
        mocks.visibleHeight = visibleHeight;
        const onMove = vi.fn();
        try {
            render(<ScheduleGrid tables={tables} bookings={[{...booking, endsAt: 60 * 60_000}]} windowStart={0} windowEnd={hours * 60 * 60_000}
                timeZone='UTC' now={NaN} intervalMinutes={30} onEdit={vi.fn()} onMove={onMove} />);
            const column = screen.getByRole('group', {name: 'T2 schedule'});

            expect(window.getComputedStyle(column).height).toBe(`${expected}px`);
            // Picked up at its middle, half an hour below its start, and dropped an hour later.
            const hour = expected / hours;
            fireEvent.dragStart(screen.getByRole('button', {name: /Ada Lee/}), {clientY: hour / 2, dataTransfer: {setData: vi.fn(), effectAllowed: 'move'}});
            fireEvent.drop(column, {clientY: hour * 1.5});
            expect(onMove).toHaveBeenCalledWith({id: 'b', tableId: 't2', startsAt: 60 * 60_000, endsAt: 120 * 60_000});
        } finally {
            vi.unstubAllGlobals();
        }
    });

    test('draws bookings, times and the current time to the scale of a stretched day', () => {
        mocks.visibleHeight = 424;
        render(<ScheduleGrid tables={tables} bookings={[{...booking, startsAt: 30 * 60_000}]} windowStart={0} windowEnd={120 * 60_000}
            timeZone='UTC' now={60 * 60_000} intervalMinutes={30} onEdit={vi.fn()} onMove={vi.fn()} />);
        const card = window.getComputedStyle(screen.getByRole('button', {name: /Ada Lee/}));
        const currentTime = screen.getAllByText('01:00')[1]!.parentElement!.parentElement!;

        // Three pixels a minute, with a pixel of air around the card and three above a time.
        expect([card.top, card.height]).toEqual(['91px', '178px']);
        expect(window.getComputedStyle(screen.getByText('00:30')).top).toBe('93px');
        expect(window.getComputedStyle(currentTime).top).toBe(`${64 + 180}px`);
    });

    test('drags arrival-only event markers without treating their visual size as a duration', () => {
        vi.stubGlobal('DragEvent', MouseEvent);
        const onMove = vi.fn();
        try {
            render(<ScheduleGrid tables={tables} bookings={[{...booking, arrivalOnly: true}]} windowStart={0} windowEnd={180 * 60_000}
                timeZone='UTC' now={NaN} intervalMinutes={30} onEdit={vi.fn()} onMove={onMove} />);

            const card = screen.getByRole('button', {name: /Ada Lee/});
            expect(card).toHaveAttribute('draggable', 'true');
            expect(card.querySelector('span[aria-hidden="true"]')).toBeNull();
            fireEvent.dragStart(card, {clientY: 0, dataTransfer: {setData: vi.fn(), effectAllowed: 'move'}});
            fireEvent.drop(screen.getByRole('group', {name: 'T2 schedule'}), {clientY: 45});
            expect(onMove).toHaveBeenCalledWith({id: 'b', tableId: 't2', startsAt: 30 * 60_000, endsAt: 120 * 60_000, arrivalOnly: true});
        } finally {
            vi.unstubAllGlobals();
        }
    });

    test.each([
        ['a long day', 0, 45],
        ['a stretched day', 604, 90],
    ])('resizes a booking of %s using the snapped bottom edge', (_day, visibleHeight, halfAnHour) => {
        mocks.visibleHeight = visibleHeight;
        vi.stubGlobal('PointerEvent', MouseEvent);
        const onMove = vi.fn();
        try {
            render(<ScheduleGrid tables={tables} bookings={[booking]} windowStart={0} windowEnd={180 * 60_000}
                timeZone='UTC' now={NaN} intervalMinutes={30} onEdit={vi.fn()} onMove={onMove} />);
            const handle = screen.getByRole('button', {name: /Ada Lee/}).querySelector('span[aria-hidden="true"]')!;
            Object.defineProperty(handle, 'setPointerCapture', {value: vi.fn()});
            fireEvent.pointerDown(handle, {clientY: 100, pointerId: 1});
            fireEvent.pointerMove(handle, {clientY: 100 + halfAnHour, pointerId: 1});
            fireEvent.pointerUp(handle, {clientY: 100 + halfAnHour, pointerId: 1});
            expect(onMove).toHaveBeenCalledWith({id: 'b', tableId: 't', startsAt: 0, endsAt: 120 * 60_000});
        } finally {
            vi.unstubAllGlobals();
        }
    });

    describe('a booking that is dragged', () => {
        const hour = 60 * 60_000;
        const open = (more: Partial<ScheduleBooking> = {}, windowEnd = 4 * hour) => {
            const onMove = vi.fn();
            const onEdit = vi.fn();

            render(<ScheduleGrid tables={tables} bookings={[{...booking, ...more}]} windowStart={0} windowEnd={windowEnd}
                timeZone='UTC' now={NaN} intervalMinutes={30} onEdit={onEdit} onMove={onMove} />);

            return {onMove, onEdit, card: screen.getByRole('button', {name: /Ada Lee/}), other: screen.getByRole('group', {name: 'T2 schedule'})};
        };
        const dataTransfer = {setData: vi.fn(), effectAllowed: 'move'};

        beforeEach(() => vi.stubGlobal('DragEvent', MouseEvent));
        afterEach(() => vi.unstubAllGlobals());

        test('can be dropped on a table, while a file from the desktop cannot', () => {
            const {card, other} = open();

            // `fireEvent` tells whether the page left the event alone, which refuses the drop.
            expect(fireEvent.dragOver(other)).toBe(true);
            fireEvent.dragStart(card, {clientY: 0, dataTransfer});
            expect(fireEvent.dragOver(other)).toBe(false);
        });

        test('moves nowhere when the drag was cancelled, or ends outside the working hours', () => {
            const {card, other, onMove} = open();

            fireEvent.dragStart(card, {clientY: 0, dataTransfer});
            fireEvent.dragEnd(card);
            fireEvent.drop(other, {clientY: 60});
            expect(onMove).not.toHaveBeenCalled();

            fireEvent.dragStart(card, {clientY: 0, dataTransfer});
            fireEvent.drop(other, {clientY: 10_000});
            expect(onMove).not.toHaveBeenCalled();
        });

        test('is not made longer by a stretch that was given up, and a click on its edge does not open it', () => {
            const {card, onMove, onEdit} = open();
            const edge = card.querySelector('[aria-hidden="true"]:last-child') as HTMLElement;
            edge.setPointerCapture = vi.fn();

            fireEvent.click(edge);
            expect(onEdit).not.toHaveBeenCalled();
            fireEvent.pointerMove(edge, {clientY: 90});
            fireEvent.pointerDown(edge, {clientY: 0, pointerId: 1});
            fireEvent.pointerMove(edge, {clientY: 90});
            fireEvent.pointerCancel(edge);
            fireEvent.pointerUp(edge);
            expect(onMove).not.toHaveBeenCalled();
        });
    });

    test('leaves out a booking outside the hours that are shown, and reads well for a single guest', () => {
        render(<ScheduleGrid tables={tables} bookings={[{...booking, guestsCount: 1}, {...booking, id: 'late', guestName: 'Late Guest', startsAt: 9 * 60 * 60_000, endsAt: 10 * 60 * 60_000}]}
            windowStart={0} windowEnd={120 * 60_000} timeZone='UTC' now={NaN} intervalMinutes={30} onEdit={vi.fn()} onMove={vi.fn()} />);

        expect(screen.getByRole('button', {name: 'Ada Lee, 1 guest, 00:00'})).toBeInTheDocument();
        expect(screen.queryByText('Late Guest')).not.toBeInTheDocument();
    });

    test('a venue without tables and a day without hours show an empty grid instead of failing', () => {
        render(<ScheduleGrid tables={[]} bookings={[]} windowStart={0} windowEnd={0} timeZone='UTC' now={NaN} intervalMinutes={30} onEdit={vi.fn()} onMove={vi.fn()} />);

        expect(screen.getByRole('region', {name: 'Reservation schedule grid'})).toBeInTheDocument();
        expect(screen.queryByRole('group')).not.toBeInTheDocument();
    });
});
