import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import LoadMoreButton from '@modules/events/components/LoadMoreButton';

function renderLoadMoreButton(onClick?: () => void) {
    return render(
        <ThemeProvider>
            <LoadMoreButton onClick={onClick ?? vi.fn()} />
        </ThemeProvider>,
    );
}

describe('LoadMoreButton', () => {
    test('renders button text', () => {
        renderLoadMoreButton();

        expect(screen.getByText('Load More Events')).toBeInTheDocument();
    });

    test('renders chevron icon', () => {
        const {container} = renderLoadMoreButton();

        expect(
            container.querySelector('[data-testid="KeyboardArrowDownRoundedIcon"]'),
        ).toBeInTheDocument();
    });

    test('fires onClick when clicked', () => {
        const onClick = vi.fn();
        renderLoadMoreButton(onClick);

        fireEvent.click(screen.getByText('Load More Events'));

        expect(onClick).toHaveBeenCalledTimes(1);
    });

    test('is full width', () => {
        renderLoadMoreButton();

        const button = screen.getByRole('button');
        expect(button).toHaveClass('MuiButton-fullWidth');
    });
});
