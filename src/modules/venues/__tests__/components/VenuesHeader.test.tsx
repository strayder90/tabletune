import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import type {VenuesHeaderProps} from '@modules/venues/types';
import VenuesHeader from '@modules/venues/components/VenuesHeader';
import {ThemeProvider} from '@utils/mui';

function renderComponent(props: Partial<VenuesHeaderProps> = {}) {
    const defaultProps = {
        onCreateClick: vi.fn(),
        venueCount: 2,
    };

    return render(
        <ThemeProvider>
            <VenuesHeader {...defaultProps} {...props} />
        </ThemeProvider>
    );
}

describe('VenuesHeader', () => {
    test('renders title and count', () => {
        renderComponent({venueCount: 3});

        expect(screen.getByText('Venues')).toBeInTheDocument();
        expect(screen.getByText(/3 venues/)).toBeInTheDocument();
    });

    test('renders singular "venue" when count is 1', () => {
        renderComponent({venueCount: 1});

        expect(screen.getByText(/1 venue/)).toBeInTheDocument();
    });

    test('renders add button', () => {
        renderComponent();

        const button = screen.getByRole('button', {name: /add venue/i});
        expect(button).toBeInTheDocument();
    });

    test('calls onCreateClick when button is clicked', () => {
        const onCreateClick = vi.fn();
        renderComponent({onCreateClick});

        fireEvent.click(screen.getByRole('button', {name: /add venue/i}));

        expect(onCreateClick).toHaveBeenCalledTimes(1);
    });

    test('renders with responsive layout', () => {
        const {container} = renderComponent();

        const stack = container.querySelector('[class*="MuiStack"]');
        expect(stack).toBeInTheDocument();
    });
});
