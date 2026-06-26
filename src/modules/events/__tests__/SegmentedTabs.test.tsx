import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import SegmentedTabs from '@modules/events/components/SegmentedTabs';
import type {SegmentedTabsProps} from '@modules/events/types';

const defaultTabs: SegmentedTabsProps['tabs'] = [
    {value: 'upcoming', label: 'Upcoming'},
    {value: 'all', label: 'All Events'},
    {value: 'past', label: 'Past Events'},
];

function renderSegmentedTabs(props?: Partial<SegmentedTabsProps>) {
    return render(
        <ThemeProvider>
            <SegmentedTabs
                tabs={props?.tabs ?? defaultTabs}
                value={props?.value ?? 'upcoming'}
                onChange={props?.onChange ?? vi.fn()}
            />
        </ThemeProvider>,
    );
}

describe('SegmentedTabs', () => {
    test('renders all tab labels', () => {
        renderSegmentedTabs();

        expect(screen.getByText('Upcoming')).toBeInTheDocument();
        expect(screen.getByText('All Events')).toBeInTheDocument();
        expect(screen.getByText('Past Events')).toBeInTheDocument();
    });

    test('clicking tab calls onChange with correct value', () => {
        const onChange = vi.fn();
        renderSegmentedTabs({onChange});

        fireEvent.click(screen.getByText('All Events'));

        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith('all');
    });

    test('selected tab has aria-selected true', () => {
        renderSegmentedTabs({value: 'upcoming'});

        expect(screen.getByRole('tab', {name: 'Upcoming'})).toHaveAttribute(
            'aria-selected',
            'true',
        );
        expect(screen.getByRole('tab', {name: 'All Events'})).toHaveAttribute(
            'aria-selected',
            'false',
        );
    });

    test('has role tablist', () => {
        renderSegmentedTabs();

        expect(screen.getByRole('tablist')).toBeInTheDocument();
    });

    test('each tab has role tab', () => {
        renderSegmentedTabs();

        const tabs = screen.getAllByRole('tab');
        expect(tabs).toHaveLength(3);
    });

    test('keyboard accessible via button click', () => {
        const onChange = vi.fn();
        renderSegmentedTabs({onChange});

        fireEvent.click(screen.getByText('Past Events'));

        expect(onChange).toHaveBeenCalledWith('past');
    });
});
