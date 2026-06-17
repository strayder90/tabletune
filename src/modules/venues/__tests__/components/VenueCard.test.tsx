import React from 'react';
import {render, screen, fireEvent} from '@testing-library/react';
import type {Timestamp} from 'firebase/firestore';
import {describe, expect, test, vi} from 'vitest';

import type {Venue} from '@/types/firestore';
import VenueCard from '@modules/venues/components/VenueCard';
import type {VenueCardProps} from '@modules/venues/types';
import {ThemeProvider} from '@utils/mui';

function renderComponent(props: Partial<VenueCardProps> = {}) {
    const mockVenue: Venue = {
        id: 'v1',
        name: 'Club A',
        type: 'nightclub',
        address: '123 Main St',
        ownerId: 'user-1',
        organizationId: '',
        active: false,
        createdAt: {toDate: () => new Date('2024-01-15')} as unknown as Timestamp,
        updatedAt: {toDate: () => new Date()} as unknown as Timestamp,
    };

    const defaultProps = {
        venue: mockVenue,
        onSelectClick: vi.fn(),
        isSelecting: false,
    };

    return render(
        <ThemeProvider>
            <VenueCard {...defaultProps} {...props} />
        </ThemeProvider>
    );
}

describe('VenueCard', () => {
    test('renders card with venue data', () => {
        renderComponent();

        expect(screen.getByText('Club A')).toBeInTheDocument();
        expect(screen.getByText('nightclub')).toBeInTheDocument();
        expect(screen.getByText('123 Main St')).toBeInTheDocument();
    });

    test('renders SELECT VENUE button', () => {
        renderComponent();

        const button = screen.getByRole('button', {name: /choose venue/i});
        expect(button).toBeInTheDocument();
    });

    test('button has min height of 44px', () => {
        renderComponent();

        const button = screen.getByRole('button', {name: /choose venue/i});
        expect(button).toHaveStyle('minHeight: 44px');
    });

    test('calls onSelectClick when button is clicked', () => {
        const onSelectClick = vi.fn();
        renderComponent({onSelectClick});

        fireEvent.click(screen.getByRole('button', {name: /choose venue/i}));

        expect(onSelectClick).toHaveBeenCalledWith('v1');
    });

    test('renders apartment icon', () => {
        const {container} = renderComponent();

        const icon = container.querySelector('svg');
        expect(icon).toBeInTheDocument();
    });
});
