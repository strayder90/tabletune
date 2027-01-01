import {act, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import ScheduledReservationField from '@modules/reservations/components/ScheduledReservationField';
import type {ScheduledReservationOption} from '@modules/reservations/utils/scheduledReservationOption';

const guest = (id: string, name: string, time: string, group = 'Day to day'): ScheduledReservationOption =>
    ({id, name, details: `${time} · 2 guests`, label: `${name} - ${time} - 2 guests`, group});
const options = [guest('mica', 'Mića Stefanović', '15:45'), guest('walk-in', 'Walk in', '16:20'), guest('party', 'Walk in', '21:00', 'Event')];
const onSelect = vi.fn();

const field = (props: {loading?: boolean; failed?: boolean; value?: ScheduledReservationOption} = {}) => (
    <ScheduledReservationField checked value={null} options={options} onCheckedChange={vi.fn()} onSelect={onSelect} {...props} />
);
const openList = () => fireEvent.click(screen.getByRole('button', {name: 'Choose guest'}));
const searchFor = (text: string) => fireEvent.change(screen.getByPlaceholderText('Search scheduled reservations'), {target: {value: text}});
const shownGuests = () => screen.queryAllByRole('option').map((option) => option.textContent);

describe('the booked guests on a phone', () => {
    const {matchMedia} = window;

    beforeEach(() => {
        onSelect.mockReset();
        window.matchMedia = (query) => ({...matchMedia(query), matches: query.includes('max-width:599.95px')});
    });

    afterEach(() => {
        window.matchMedia = matchMedia;
    });

    test('opens as a list without the keyboard, and gives the table to the guest who is tapped', async () => {
        render(field());
        openList();

        expect(shownGuests()).toEqual(['Mića Stefanović15:45 · 2 guests', 'Walk in16:20 · 2 guests', 'Walk in21:00 · 2 guests']);
        expect(screen.getByPlaceholderText('Search scheduled reservations')).not.toHaveFocus();
        fireEvent.click(within(screen.getByRole('group', {name: 'Event'})).getByRole('option'));

        expect(onSelect).toHaveBeenCalledExactlyOnceWith('party');
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });

    test('shows who was chosen, and lets somebody else be chosen', () => {
        render(field({value: options[0]}));
        fireEvent.click(screen.getByRole('button', {name: /^Mića Stefanović.*15:45.*Change$/}));

        expect(screen.getByRole('option', {selected: true})).toHaveTextContent('Mića Stefanović');
        fireEvent.click(screen.getAllByRole('option')[1]!);
        expect(onSelect).toHaveBeenCalledExactlyOnceWith('walk-in');
    });

    test('finds guests by name without their accents, or by time, and forgets the search when it closes', async () => {
        render(field());
        openList();
        searchFor('stefanovic ');
        expect(shownGuests()).toEqual(['Mića Stefanović15:45 · 2 guests']);
        searchFor('16:20');
        expect(shownGuests()).toEqual(['Walk in16:20 · 2 guests']);
        searchFor('nobody');
        expect(shownGuests()).toEqual([]);
        expect(screen.getByRole('status')).toHaveTextContent('No guest found');

        fireEvent.click(screen.getByRole('button', {name: 'Close guest list'}));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        openList();
        expect(shownGuests()).toHaveLength(3);
    });

    test('puts the keyboard away when the list is scrolled', () => {
        render(field());
        openList();
        const search = screen.getByPlaceholderText('Search scheduled reservations');

        act(() => search.focus());
        expect(search).toHaveFocus();
        fireEvent.touchMove(screen.getByRole('listbox'));
        expect(search).not.toHaveFocus();
    });

    test('says so when the guests could not be loaded', () => {
        render(field({failed: true}));

        expect(screen.getByText('Unable to load scheduled reservations.')).toBeInTheDocument();
    });

    test('waits for the names before anybody can be chosen', () => {
        const {rerender} = render(field({loading: true}));

        openList();
        expect(shownGuests()).toEqual([]);
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.getByRole('status')).toBeEmptyDOMElement();

        rerender(field());
        expect(shownGuests()).toHaveLength(3);
    });
});
