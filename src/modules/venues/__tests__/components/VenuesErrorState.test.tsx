import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import VenuesErrorState from '@modules/venues/components/VenuesErrorState';
import {ThemeProvider} from '@utils/mui';

function renderComponent(props: Record<string, unknown> = {}) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const safeProps = props as any;
    const defaultProps = {
        error: new Error('Test error'),
        onRetry: vi.fn(),
    };

    return render(
        <ThemeProvider>
            <VenuesErrorState {...defaultProps} {...safeProps} />
        </ThemeProvider>
    );
}

describe('VenuesErrorState', () => {
    test('renders error heading', () => {
        renderComponent();

        expect(screen.getByText('Error loading venues')).toBeInTheDocument();
    });

    test('renders error message', () => {
        renderComponent({error: new Error('Failed to connect')});

        expect(screen.getByText('Failed to connect')).toBeInTheDocument();
    });

    test('renders default error message when error is null', () => {
        renderComponent({error: null});

        expect(screen.getByText(/Unable to fetch venue data/)).toBeInTheDocument();
    });

    test('renders Retry button', () => {
        renderComponent();

        const button = screen.getByRole('button', {name: /retry/i});
        expect(button).toBeInTheDocument();
    });

    test('calls onRetry when Retry button is clicked', () => {
        const onRetry = vi.fn();
        renderComponent({onRetry});

        fireEvent.click(screen.getByRole('button', {name: /retry/i}));

        expect(onRetry).toHaveBeenCalledTimes(1);
    });

    test('renders Go Back button when onBack is provided', () => {
        renderComponent({onBack: vi.fn()});

        const button = screen.getByRole('button', {name: /go back/i});
        expect(button).toBeInTheDocument();
    });

    test('calls onBack when Go Back button is clicked', () => {
        const onBack = vi.fn();
        renderComponent({onBack});

        fireEvent.click(screen.getByRole('button', {name: /go back/i}));

        expect(onBack).toHaveBeenCalledTimes(1);
    });

    test('does not render Go Back button when onBack is not provided', () => {
        renderComponent({onBack: undefined});

        const buttons = screen.getAllByRole('button');
        expect(buttons).toHaveLength(1); // Only Retry button
    });

    test('renders error icon', () => {
        const {container} = renderComponent();

        const icon = container.querySelector('svg');
        expect(icon).toBeInTheDocument();
    });
});
