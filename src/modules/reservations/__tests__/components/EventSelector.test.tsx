import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, render, screen, within} from '@testing-library/react';

import {ThemeProvider, theme as appTheme} from '@utils/mui';
import EventSelector from '@modules/reservations/components/EventSelector';
import type {EventSelectorProps} from '@modules/reservations/types';
import type {Event} from '@/types/firestore';

vi.mock('@modules/reservations/utils/eventLabels', () => ({
    getEventRelativeLabel: (startDate: string) =>
        startDate === '2026-12-02' ? 'Tomorrow' : 'Today',
}));

const events: Event[] = [
    {
        id: 'event-1',
        name: 'Event One',
        startDate: '2026-12-01',
        organizationId: 'org-1',
        venueId: 'venue-1',
        description: '',
        endDate: '2026-12-01',
        floorMapSnapshotId: null,
        status: 'confirmed',
        createdAt: '',
        updatedAt: '',
    },
    {
        id: 'event-2',
        name: 'Event Two',
        startDate: '2026-12-02',
        organizationId: 'org-1',
        venueId: 'venue-1',
        description: '',
        endDate: '2026-12-02',
        floorMapSnapshotId: null,
        status: 'confirmed',
        createdAt: '',
        updatedAt: '',
    },
];

const defaultProps: EventSelectorProps = {
    events,
    selectedEventId: null,
    onChange: vi.fn(),
};

function renderSelector(overrides: Partial<EventSelectorProps> = {}): EventSelectorProps & {unmount: () => void} {
    const props = {...defaultProps, ...overrides};
    const view = render(
        <ThemeProvider>
            <EventSelector {...props} />
        </ThemeProvider>,
    );

    return {...props, unmount: view.unmount};
}

describe('EventSelector — default MUI branch', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('given the default mode, when rendered, then a MUI combobox shows the empty copy and no native select exists', () => {
        renderSelector();

        expect(screen.getByRole('combobox')).toBeInTheDocument();
        expect(screen.getByText('Select event')).toBeInTheDocument();
        expect(document.querySelectorAll('select')).toHaveLength(0);
        expect(screen.queryByTestId('reservations-event-filter')).not.toBeInTheDocument();
    });

    test('given a selected event, when rendered, then the closed MUI control keeps name and relative label', () => {
        renderSelector({selectedEventId: 'event-2'});

        const control = screen.getByRole('combobox');

        expect(within(control).getByText('Event Two')).toBeInTheDocument();
        expect(within(control).getByText('Tomorrow')).toBeInTheDocument();
    });

    test('given the MUI menu is opened, when an event is chosen, then its id reaches onChange and menu copy stays frozen', () => {
        const onChange = vi.fn();
        renderSelector({onChange});

        fireEvent.mouseDown(screen.getByRole('combobox'));
        const listbox = screen.getByRole('listbox');
        const options = within(listbox).getAllByRole('option');

        expect(options.map((option) => option.textContent)).toEqual([
            'Select an event',
            'Event OneToday',
            'Event TwoTomorrow',
        ]);

        fireEvent.click(within(listbox).getByRole('option', {name: /Event Two/}));

        expect(onChange).toHaveBeenCalledWith('event-2');
    });

    test('given disabled prop or zero events, when rendered, then the MUI control is disabled', () => {
        const {unmount} = renderSelector({disabled: true});

        expect(screen.getByRole('combobox')).toHaveClass('Mui-disabled');

        unmount();
        renderSelector({events: [], disabled: false});

        expect(screen.getByRole('combobox')).toHaveClass('Mui-disabled');
    });
});

describe('EventSelector — native sheet branch', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('given native mode, when rendered, then a labelled real select carries the unique id and test id', () => {
        renderSelector({native: true, selectedEventId: 'event-1'});

        const select = screen.getByTestId('reservations-event-filter');

        expect(select.tagName).toBe('SELECT');
        expect(select).toHaveAttribute('id', 'reservations-event-filter');
        expect(screen.getByRole('combobox', {name: 'Event'})).toBe(select);
        expect(screen.getByLabelText('Event')).toBe(select);
        expect(select).toHaveValue('event-1');
    });

    test('given selector events, when rendered natively, then a disabled empty option precedes labelled event options', () => {
        renderSelector({native: true});

        const options = within(screen.getByTestId('reservations-event-filter')).getAllByRole('option');

        expect(options.map((option) => option.textContent)).toEqual([
            'Select event',
            'Event One — Today',
            'Event Two — Tomorrow',
        ]);
        expect(options.map((option) => option.getAttribute('value'))).toEqual([
            '',
            'event-1',
            'event-2',
        ]);
        expect(options[0]).toBeDisabled();
    });

    test('given a native picker, when an option changes, then onChange receives the id and empty maps to null', () => {
        const onChange = vi.fn();
        renderSelector({native: true, onChange, selectedEventId: 'event-1'});
        const select = screen.getByTestId('reservations-event-filter');

        fireEvent.change(select, {target: {value: 'event-2'}});
        expect(onChange).toHaveBeenLastCalledWith('event-2');

        fireEvent.change(select, {target: {value: ''}});
        expect(onChange).toHaveBeenLastCalledWith(null);
    });

    test('given disabled prop or zero events, when rendered natively, then the real select is disabled', () => {
        const {unmount} = renderSelector({native: true, disabled: true});

        expect(screen.getByTestId('reservations-event-filter')).toBeDisabled();

        unmount();
        renderSelector({native: true, events: []});

        const select = screen.getByTestId('reservations-event-filter');

        expect(select).toBeDisabled();
        expect(within(select).getAllByRole('option').map((option) => option.textContent)).toEqual([
            'Select event',
        ]);
    });

    test('given native mode, when rendered, then no MUI popup, glass layer or select arrow is mounted', () => {
        renderSelector({native: true});

        expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
        expect(document.querySelector('.MuiMenu-root, .MuiPopover-root, .MuiPaper-root')).toBeNull();
        expect(document.querySelector('.MuiSelect-icon')).toBeNull();
        expect(document.querySelector('[style*="backdrop-filter"], [style*="backdropFilter"]')).toBeNull();
    });

    test('given native mode, when rendered, then compact local tokens and a shrunk label are applied', () => {
        renderSelector({native: true});
        const select = screen.getByTestId('reservations-event-filter');
        const field = select.closest('.MuiFormControl-root') as HTMLElement;
        const inputRoot = select.closest('.MuiOutlinedInput-root') as HTMLElement;
        const outline = inputRoot.querySelector('.MuiOutlinedInput-notchedOutline') as HTMLElement;
        const label = document.querySelector('label[for="reservations-event-filter"]') as HTMLElement;

        expect(field).toHaveStyle({flex: '1 1 0', minWidth: 0});
        expect(inputRoot).toHaveStyle({
            height: '44px',
            minHeight: '44px',
            boxSizing: 'border-box',
            borderRadius: '14px',
            backgroundColor: appTheme.palette.backgroundInput,
        });
        expect(outline).toHaveStyle({borderColor: appTheme.palette.borderPrimary, borderRadius: '14px'});
        expect(select).toHaveStyle({color: appTheme.palette.text.primary, fontSize: '14px'});
        expect(label).toHaveClass('MuiInputLabel-shrink');
        expect(label).toHaveStyle({color: appTheme.palette.textMuted});
    });
});
