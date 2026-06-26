import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import FilterButton from '@modules/events/components/FilterButton';

function renderFilterButton(count: number = 0, onClick?: () => void) {
    return render(
        <ThemeProvider>
            <FilterButton activeFilterCount={count} onClick={onClick ?? vi.fn()} />
        </ThemeProvider>,
    );
}

describe('FilterButton', () => {
    test('renders filter label', () => {
        renderFilterButton();

        expect(screen.getByText('Filter')).toBeInTheDocument();
    });

    test('renders TuneRounded icon', () => {
        const {container} = renderFilterButton();

        expect(container.querySelector('[data-testid="TuneRoundedIcon"]')).toBeInTheDocument();
    });

    test('shows badge with count when count > 0', () => {
        const {container} = renderFilterButton(3);

        const badge = container.querySelector('.MuiBadge-badge');
        expect(badge).toBeInTheDocument();
        expect(badge).toHaveTextContent('3');
    });

    test('click handler fires', () => {
        const onClick = vi.fn();
        renderFilterButton(0, onClick);

        fireEvent.click(screen.getByText('Filter'));

        expect(onClick).toHaveBeenCalledTimes(1);
    });

    test('click handler fires on icon click', () => {
        const onClick = vi.fn();
        renderFilterButton(0, onClick);

        fireEvent.click(screen.getByTestId('TuneRoundedIcon'));

        expect(onClick).toHaveBeenCalledTimes(1);
    });
});
