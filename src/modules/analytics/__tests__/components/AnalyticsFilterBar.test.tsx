import React from 'react';
import {fireEvent, render, screen, within} from '@testing-library/react';
import {afterEach, describe, expect, test, vi} from 'vitest';
import {LocalizationProvider} from '@mui/x-date-pickers/LocalizationProvider';
import {AdapterDayjs} from '@mui/x-date-pickers/AdapterDayjs';

import {ThemeProvider} from '@utils/mui';
import AnalyticsFilterBar from '@modules/analytics/components/AnalyticsFilterBar';
import type {AnalyticsFilters, AnalyticsVenueScope} from '@modules/analytics/types';

const filters: AnalyticsFilters = {
    venueId: 'venue-1',
    preset: 'custom',
    eventId: 'event-2',
    customStart: '2026-11-10',
    customEnd: '2026-11-12',
};

const venueOptions: AnalyticsVenueScope[] = [
    {id: 'venue-1', name: 'Main Room', organizationId: 'org-1', ownerId: 'owner-1'},
    {id: 'venue-2', name: 'Rooftop', organizationId: 'org-2', ownerId: 'owner-2'},
];

const eventOptions = [
    {id: 'event-1', name: 'Friday Night'},
    {id: 'event-2', name: 'Saturday Night'},
];

const handlers = () => ({
    onVenueChange: vi.fn(),
    onPresetChange: vi.fn(),
    onEventChange: vi.fn(),
    onCustomStartChange: vi.fn(),
    onCustomEndChange: vi.fn(),
});

type Handlers = ReturnType<typeof handlers>;

const VIEWPORTS = [320, 375, 768, 1280] as const;
const defaultMatchMedia = window.matchMedia;

function setViewport(width: number): void {
    Object.defineProperty(window, 'matchMedia', {
        writable: true,
        value: (query: string): MediaQueryList => {
            const minWidth = Number(query.match(/min-width:\s*(\d+(?:\.\d+)?)px/)?.[1] ?? 0);

            return {
                matches: width >= minWidth,
                media: query,
                onchange: null,
                addListener: () => {},
                removeListener: () => {},
                addEventListener: () => {},
                removeEventListener: () => {},
                dispatchEvent: () => false,
            };
        },
    });
}

function renderBar(rangeError: string | null = null, overrides: {
    currentFilters?: AnalyticsFilters;
    venues?: AnalyticsVenueScope[];
    callbacks?: Handlers;
    useNativeSelect?: boolean;
} = {}) {
    const callbacks = overrides.callbacks ?? handlers();

    render(
        <ThemeProvider>
            <LocalizationProvider dateAdapter={AdapterDayjs}>
                <AnalyticsFilterBar
                    venueOptions={overrides.venues ?? venueOptions}
                    filters={overrides.currentFilters ?? filters}
                    eventOptions={eventOptions}
                    rangeError={rangeError}
                    useNativeSelect={overrides.useNativeSelect}
                    {...callbacks}
                />
            </LocalizationProvider>
        </ThemeProvider>
    );

    return callbacks;
}

async function openMuiSelect(label: string): Promise<HTMLElement> {
    fireEvent.mouseDown(screen.getByLabelText(label));

    return screen.findByRole('listbox', {hidden: true});
}



describe('AnalyticsFilterBar', () => {
    afterEach(() => {
        Object.defineProperty(window, 'matchMedia', {writable: true, value: defaultMatchMedia});
    });

    test('given loaded events, when rendered, then preset and event controls expose all options', () => {
        // GIVEN a filter bar with two events
        // WHEN it is rendered
        renderBar();

        // THEN both controls are labelled and "All Events" is the neutral default option
        expect(screen.getByTestId('analytics-filter-bar')).toBeInTheDocument();
        expect(screen.getByLabelText('Date range')).toHaveValue('custom');
        expect(screen.getByRole('option', {name: 'This week'})).toBeInTheDocument();
        expect(screen.getByLabelText('Event')).toHaveValue('event-2');
        expect(screen.getByRole('option', {name: 'All Events'})).toHaveValue('all');
        expect(screen.getByRole('option', {name: 'Saturday Night'})).toBeInTheDocument();
    });

    test('given the default This week preset, when rendered, then Date range shows This week in native (mobile) mode', () => {
        // GIVEN the default preset used on initial load
        // WHEN the bar renders (native select = mobile/sheet default)
        renderBar(null, {currentFilters: {...filters, preset: 'thisWeek'}});

        // THEN the Date range control shows This week
        expect(screen.getByLabelText('Date range')).toHaveValue('thisWeek');
    });

    test('given the default This week preset, when rendered, then Date range shows This week in desktop MUI mode', () => {
        // GIVEN the default preset used on initial load
        // WHEN the desktop bar renders with MUI selects
        renderBar(null, {currentFilters: {...filters, preset: 'thisWeek'}, useNativeSelect: false});

        // THEN the visible MUI combobox shows This week
        expect(screen.getByLabelText('Date range')).toHaveTextContent('This week');
    });

    test('given custom mode, when other filters change, then the corresponding handlers receive the new values', () => {
        // GIVEN custom mode with valid dates
        const callbacks = handlers();

        // WHEN preset and event controls are changed
        renderBar(null, {callbacks});
        fireEvent.change(screen.getByLabelText('Date range'), {target: {value: 'lastWeek'}});
        fireEvent.change(screen.getByLabelText('Event'), {target: {value: 'event-1'}});

        // THEN the page's filter state callbacks are invoked for non-date controls
        expect(callbacks.onPresetChange).toHaveBeenCalledWith('lastWeek');
        expect(callbacks.onEventChange).toHaveBeenCalledWith('event-1');
        // Date pickers use the MUI X API; presence is covered by other tests
        expect(screen.getByTestId('analytics-custom-start')).toBeInTheDocument();
        expect(screen.getByTestId('analytics-custom-end')).toBeInTheDocument();
    });

    test('given an invalid custom range, when rendered, then the error is shown inline', () => {
        // GIVEN a validation message from the filter hook
        // WHEN the bar renders
        renderBar('Enter a valid start date, end date, and ordering.');

        // THEN the inline error is visible
        expect(screen.getByTestId('analytics-range-error')).toHaveTextContent('Enter a valid start date');
    });

    test('given a preset range, when rendered, then custom date fields are not shown', () => {
        // GIVEN a preset filter selection
        // WHEN the bar renders
        renderBar(null, {currentFilters: {...filters, preset: 'thisWeek'}});

        // THEN only the venue, preset and event controls remain
        expect(screen.queryByLabelText('Start date')).not.toBeInTheDocument();
        expect(screen.queryByLabelText('End date')).not.toBeInTheDocument();
    });

    test('given role-aware venues, when rendered, then a native Venue select precedes Date range with no All option', () => {
        // GIVEN the venues visible to the current role
        // WHEN the filter bar renders
        renderBar();

        // THEN the venue control is a labelled native select with only those venues
        const venueSelect = screen.getByTestId('analytics-venue-filter');

        expect(venueSelect.tagName).toBe('SELECT');
        expect(screen.getByLabelText('Venue')).toBe(venueSelect);
        expect(venueSelect).toHaveValue('venue-1');
        expect(within(venueSelect).getAllByRole('option').map((option) => option.textContent)).toEqual([
            'Main Room',
            'Rooftop',
        ]);
        expect(within(venueSelect).queryByRole('option', {name: /all venues/i})).not.toBeInTheDocument();

        // THEN it is the first filter control, immediately before Date range
        const dateRange = screen.getByLabelText('Date range');

        expect(venueSelect.compareDocumentPosition(dateRange) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    test('given a second venue, when its option is chosen, then only the venue handler receives the id', () => {
        // GIVEN a different venue in the role-aware list
        const callbacks = handlers();

        // WHEN that venue is selected
        renderBar(null, {callbacks});
        fireEvent.change(screen.getByTestId('analytics-venue-filter'), {target: {value: 'venue-2'}});

        // THEN the page-local scope changes without touching the other filters
        expect(callbacks.onVenueChange).toHaveBeenCalledWith('venue-2');
        expect(callbacks.onPresetChange).not.toHaveBeenCalled();
        expect(callbacks.onEventChange).not.toHaveBeenCalled();
        expect(callbacks.onCustomStartChange).not.toHaveBeenCalled();
        expect(callbacks.onCustomEndChange).not.toHaveBeenCalled();
    });

    test('given no venues for the role, when rendered, then no sentinel option is offered', () => {
        // GIVEN an empty role-aware venue list
        // WHEN the filter bar renders
        renderBar(null, {venues: []});

        // THEN the Venue select stays empty rather than inventing an "All venues" choice
        const venueSelect = screen.getByTestId('analytics-venue-filter');

        expect(within(venueSelect).queryAllByRole('option')).toHaveLength(0);
        expect(screen.getByLabelText('Venue')).toBe(venueSelect);
    });

    test('given every filter field, when rendered, then compact token-based styling is applied', () => {
        // GIVEN all five filter controls
        // WHEN the bar renders
        renderBar();

        const fields = [
            screen.getByTestId('analytics-venue-filter'),
            screen.getByLabelText('Date range'),
            screen.getByLabelText('Event'),
            screen.getByTestId('analytics-custom-start'),
            screen.getByTestId('analytics-custom-end'),
        ];

        // THEN each uses the small size and the shared input surface tokens
        fields.forEach((field) => {
            const root = field.closest<HTMLElement>('.MuiOutlinedInput-root, .MuiPickersOutlinedInput-root');
            expect(root).not.toBeNull();
            const cls = root?.className ?? '';
            expect(cls.includes('MuiInputBase-sizeSmall') || cls.includes('MuiPickersInputBase-inputSizeSmall')).toBe(true);
        });

        // THEN the row keeps its mobile stacking and zero-min-width structure
        const row = screen.getByTestId('analytics-filter-bar').firstElementChild as HTMLElement;

        expect(['0', '0px']).toContain(getComputedStyle(row).minWidth);
        expect(getComputedStyle(row).gap).toBe('16px');
    });

    test.each(VIEWPORTS)('given a %ipx viewport, when rendered, then the filter row stays constrained and stacks on mobile', (width) => {
        // GIVEN a phone, small phone, tablet or desktop viewport
        setViewport(width);

        // WHEN every filter control renders
        renderBar();

        // THEN every field is fluid (no inline fixed px width); responsive sizing is emitted via sx rules
        const bar = screen.getByTestId('analytics-filter-bar');

        bar.querySelectorAll<HTMLElement>('input, select').forEach((field) => {
            const formControl = field.closest<HTMLElement>('.MuiFormControl-root');

            expect(formControl).not.toBeNull();
            expect(formControl?.style.width).toBe('');
            expect(field.style.width).toBe('');
        });

        // THEN the responsive rules provide mobile stacking and sm+ wrapping with both touch/compact heights
        const css = Array.from(document.querySelectorAll('style'))
            .map((style) => style.textContent ?? '')
            .join('\n');

        expect(css).toContain('flex-direction:column');
        expect(css).toContain('@media (min-width:600px)');
        expect(css).toContain('44px');
        expect(css).toContain('42px');
    });

    test('given the desktop filter row, when rendered, then Date range is wide enough for Custom range and Event stays fixed-width', () => {
        // GIVEN a desktop-sized viewport (sm+ rules active via emitted CSS)
        setViewport(1280);

        // WHEN the filter bar renders with a non-custom preset (start/end hidden)
        renderBar(null, {currentFilters: {...filters, preset: 'thisWeek'}});

        // THEN start/end date controls are hidden (Event must not stretch into freed space)
        expect(screen.queryByLabelText('Start date')).not.toBeInTheDocument();
        expect(screen.queryByLabelText('End date')).not.toBeInTheDocument();

        // THEN responsive sx emits desktop sizing: Date range fixed at 200px (fits "Custom range"),
        // Event fixed at 180px and non-growing so it never fills freed row space.
        // (jsdom cannot compute layout; we assert emitted CSS rules / breakpoint tokens.)
        const css = Array.from(document.querySelectorAll('style'))
            .map((style) => style.textContent ?? '')
            .join('\n');

        expect(css).toContain('@media (min-width:600px)');
        expect(css).toContain('200px');
        expect(css).toContain('150px');
        expect(css).toContain('flex:0 0 200px');
        expect(css).toContain('flex:0 0 150px');
        expect(css).toContain('width:150px');
        expect(css).toContain('max-width:150px');
    });

    describe('given desktop non-native selects', () => {
        test('when rendered, then all three list filters remain associated with their labels', () => {
            // GIVEN the desktop instance of the filter bar
            // WHEN it renders with MUI selects
            renderBar(null, {useNativeSelect: false});

            // THEN every filter keeps its visible MUI label association and combobox semantics
            expect(screen.getByLabelText('Venue')).toHaveAttribute('role', 'combobox');
            expect(screen.getByLabelText('Date range')).toHaveAttribute('role', 'combobox');
            expect(screen.getByLabelText('Event')).toHaveAttribute('role', 'combobox');
        });

        test('when rendered, then the venue test id identifies the visible MUI select display', () => {
            // GIVEN a desktop filter bar
            // WHEN it renders with MUI selects
            renderBar(null, {useNativeSelect: false});

            // THEN the stable test id stays on the visible combobox rather than a hidden input
            const venueDisplay = screen.getByTestId('analytics-venue-filter');

            expect(venueDisplay).toBe(screen.getByLabelText('Venue'));
            expect(venueDisplay).toHaveAttribute('role', 'combobox');
            expect(venueDisplay).toHaveTextContent('Main Room');
        });

        test('when Rooftop is chosen from the Venue menu, then only the venue handler runs', async () => {
            // GIVEN the desktop filter bar with two venues
            const callbacks = handlers();

            // WHEN the MUI Venue menu is opened and the second venue is picked
            renderBar(null, {callbacks, useNativeSelect: false});
            const listbox = await openMuiSelect('Venue');
            fireEvent.click(within(listbox).getByRole('option', {name: 'Rooftop'}));

            // THEN only the page-local venue filter changes
            expect(callbacks.onVenueChange).toHaveBeenCalledTimes(1);
            expect(callbacks.onVenueChange).toHaveBeenCalledWith('venue-2');
            expect(callbacks.onPresetChange).not.toHaveBeenCalled();
            expect(callbacks.onEventChange).not.toHaveBeenCalled();
            expect(callbacks.onCustomStartChange).not.toHaveBeenCalled();
            expect(callbacks.onCustomEndChange).not.toHaveBeenCalled();
        });

        test('when Last week is chosen from the Date range menu, then only the preset handler runs', async () => {
            // GIVEN the desktop filter bar
            const callbacks = handlers();

            // WHEN a preset is picked from the MUI menu
            renderBar(null, {callbacks, useNativeSelect: false});
            const listbox = await openMuiSelect('Date range');
            fireEvent.click(within(listbox).getByRole('option', {name: 'Last week'}));

            // THEN only the preset filter changes, with the typed value preserved
            expect(callbacks.onPresetChange).toHaveBeenCalledTimes(1);
            expect(callbacks.onPresetChange).toHaveBeenCalledWith('lastWeek');
            expect(callbacks.onVenueChange).not.toHaveBeenCalled();
            expect(callbacks.onEventChange).not.toHaveBeenCalled();
        });

        test('when the Event menu opens, then All Events is first and picking an event only changes the event filter', async () => {
            // GIVEN the desktop filter bar with two events
            const callbacks = handlers();

            // WHEN the MUI Event menu is opened
            renderBar(null, {callbacks, useNativeSelect: false});
            const listbox = await openMuiSelect('Event');

            // THEN the neutral option still comes first
            expect(within(listbox).getAllByRole('option').map((option) => option.textContent)).toEqual([
                'All Events',
                'Friday Night',
                'Saturday Night',
            ]);

            // WHEN a real event is chosen
            fireEvent.click(within(listbox).getByRole('option', {name: 'Friday Night'}));

            // THEN only the event filter changes
            expect(callbacks.onEventChange).toHaveBeenCalledTimes(1);
            expect(callbacks.onEventChange).toHaveBeenCalledWith('event-1');
            expect(callbacks.onVenueChange).not.toHaveBeenCalled();
            expect(callbacks.onPresetChange).not.toHaveBeenCalled();
        });

        test('given no venues, when the Venue menu opens, then no sentinel option is offered', async () => {
            // GIVEN an empty role-aware venue list
            // WHEN the MUI Venue menu opens
            renderBar(null, {
                venues: [],
                currentFilters: {...filters, venueId: ''},
                useNativeSelect: false,
            });
            const listbox = await openMuiSelect('Venue');

            // THEN the menu stays empty instead of inventing an "All venues" choice
            expect(within(listbox).queryAllByRole('option')).toHaveLength(0);
            expect(listbox).not.toHaveTextContent(/all venues/i);
        });

        test('given date pickers, when typed dates change, then ISO values reach the date handlers', () => {
            // GIVEN an empty custom range
            const callbacks = handlers();

            // WHEN both date inputs receive valid dates in the displayed format
            renderBar(null, {
                callbacks,
                currentFilters: {...filters, customStart: '', customEnd: ''},
            });
            fireEvent.change(screen.getByTestId('analytics-custom-start'), {target: {value: '10/Nov/2026'}});
            fireEvent.change(screen.getByTestId('analytics-custom-end'), {target: {value: '12/Nov/2026'}});

            // THEN the page receives YYYY-MM-DD strings for both ends
            expect(callbacks.onCustomStartChange).toHaveBeenCalledWith('2026-11-10');
            expect(callbacks.onCustomEndChange).toHaveBeenCalledWith('2026-11-12');
        });

        test('given date pickers, when both dates are cleared, then empty values reach the date handlers', () => {
            // GIVEN a valid custom range
            const callbacks = handlers();

            // WHEN the user clears both date inputs
            renderBar(null, {callbacks});
            fireEvent.change(screen.getByTestId('analytics-custom-start'), {target: {value: ''}});
            fireEvent.change(screen.getByTestId('analytics-custom-end'), {target: {value: ''}});

            // THEN validation can suppress the range through empty ISO values
            expect(callbacks.onCustomStartChange).toHaveBeenCalledWith('');
            expect(callbacks.onCustomEndChange).toHaveBeenCalledWith('');
        });

        test('given a custom invalid range, when rendered, then the date pickers and inline error still render', () => {
            // GIVEN a custom range with a validation message
            renderBar('Enter a valid start date, end date, and ordering.', {useNativeSelect: false});

            // THEN the desktop-specific select mode leaves the date UI and error untouched
            expect(screen.getByTestId('analytics-custom-start')).toBeInTheDocument();
            expect(screen.getByTestId('analytics-custom-end')).toBeInTheDocument();
            expect(screen.getByTestId('analytics-range-error')).toHaveTextContent('Enter a valid start date');
        });
    });
});
