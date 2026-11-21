import React from 'react';
import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, test, vi} from 'vitest';

import {ThemeProvider} from '@utils/mui';
import AnalyticsFilterBar from '@modules/analytics/components/AnalyticsFilterBar';
import type {AnalyticsFilters} from '@modules/analytics/types';

const filters: AnalyticsFilters = {
    preset: 'custom',
    eventId: 'event-2',
    customStart: '2026-11-10',
    customEnd: '2026-11-12',
};

const eventOptions = [
    {id: 'event-1', name: 'Friday Night'},
    {id: 'event-2', name: 'Saturday Night'},
];

function renderBar(rangeError: string | null = null) {
    return render(
        <ThemeProvider>
            <AnalyticsFilterBar
                filters={filters}
                eventOptions={eventOptions}
                rangeError={rangeError}
                onPresetChange={vi.fn()}
                onEventChange={vi.fn()}
                onCustomStartChange={vi.fn()}
                onCustomEndChange={vi.fn()}
            />
        </ThemeProvider>
    );
}

describe('AnalyticsFilterBar', () => {
    test('given loaded events, when rendered, then preset and event controls expose all options', () => {
        // GIVEN a filter bar with two events
        // WHEN it is rendered
        renderBar();

        // THEN both controls are labelled and "All Events" is the neutral default option
        expect(screen.getByTestId('analytics-filter-bar')).toBeInTheDocument();
        expect(screen.getByLabelText('Date range')).toHaveValue('custom');
        expect(screen.getByLabelText('Event')).toHaveValue('event-2');
        expect(screen.getByRole('option', {name: 'All Events'})).toHaveValue('all');
        expect(screen.getByRole('option', {name: 'Saturday Night'})).toBeInTheDocument();
    });

    test('given custom mode, when dates change, then the corresponding handlers receive the new values', () => {
        // GIVEN custom mode with valid dates
        const onPresetChange = vi.fn();
        const onEventChange = vi.fn();
        const onCustomStartChange = vi.fn();
        const onCustomEndChange = vi.fn();

        // WHEN each control is changed
        render(
            <ThemeProvider>
                <AnalyticsFilterBar
                    filters={filters}
                    eventOptions={eventOptions}
                    rangeError={null}
                    onPresetChange={onPresetChange}
                    onEventChange={onEventChange}
                    onCustomStartChange={onCustomStartChange}
                    onCustomEndChange={onCustomEndChange}
                />
            </ThemeProvider>
        );
        fireEvent.change(screen.getByLabelText('Date range'), {target: {value: 'lastWeek'}});
        fireEvent.change(screen.getByLabelText('Event'), {target: {value: 'event-1'}});
        fireEvent.change(screen.getByLabelText('Start date'), {target: {value: '2026-11-01'}});
        fireEvent.change(screen.getByLabelText('End date'), {target: {value: '2026-11-05'}});

        // THEN the page's filter state callbacks are invoked with the raw values
        expect(onPresetChange).toHaveBeenCalledWith('lastWeek');
        expect(onEventChange).toHaveBeenCalledWith('event-1');
        expect(onCustomStartChange).toHaveBeenCalledWith('2026-11-01');
        expect(onCustomEndChange).toHaveBeenCalledWith('2026-11-05');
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
        render(
            <ThemeProvider>
                <AnalyticsFilterBar
                    filters={{...filters, preset: 'thisWeek'}}
                    eventOptions={eventOptions}
                    rangeError={null}
                    onPresetChange={vi.fn()}
                    onEventChange={vi.fn()}
                    onCustomStartChange={vi.fn()}
                    onCustomEndChange={vi.fn()}
                />
            </ThemeProvider>
        );

        // THEN only the preset and event controls remain
        expect(screen.queryByLabelText('Start date')).not.toBeInTheDocument();
        expect(screen.queryByLabelText('End date')).not.toBeInTheDocument();
    });
});
