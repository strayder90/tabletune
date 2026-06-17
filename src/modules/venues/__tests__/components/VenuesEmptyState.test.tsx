import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import type {VenuesEmptyStateProps} from '@modules/venues/types';
import VenuesEmptyState from '@modules/venues/components/VenuesEmptyState';
import {ThemeProvider} from '@utils/mui';

function renderComponent(props: Partial<VenuesEmptyStateProps> = {}) {
    const defaultProps = {
        onCreateClick: vi.fn(),
    };

    return render(
        <ThemeProvider>
            <VenuesEmptyState {...defaultProps} {...props} />
        </ThemeProvider>
    );
}

describe('VenuesEmptyState', () => {
    test('renders empty state message', () => {
        renderComponent();

        expect(screen.getByText('No venue created yet')).toBeInTheDocument();
        expect(screen.getByText(/Create your first venue/)).toBeInTheDocument();
    });

    test('renders button', () => {
        renderComponent();

        const button = screen.getByRole('button', {name: /add new venue/i});
        expect(button).toBeInTheDocument();
    });

    test('calls onCreateClick when button is clicked', () => {
        const onCreateClick = vi.fn();
        renderComponent({onCreateClick});

        fireEvent.click(screen.getByRole('button', {name: /add new venue/i}));

        expect(onCreateClick).toHaveBeenCalledTimes(1);
    });

    test('renders location city icon', () => {
        const {container} = renderComponent();

        const icon = container.querySelector('svg');
        expect(icon).toBeInTheDocument();
    });

    test('has centered layout', () => {
        const {container} = renderComponent();

        const box = container.firstChild;
        expect(box).toHaveStyle('alignItems: center');
        expect(box).toHaveStyle('justifyContent: center');
    });
});
