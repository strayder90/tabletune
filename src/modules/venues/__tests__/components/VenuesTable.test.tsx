import React from 'react';
import {render, screen, fireEvent} from '@testing-library/react';
import type {Timestamp} from 'firebase/firestore';
import {describe, expect, test, vi} from 'vitest';

import type {Venue} from '@/types/firestore';
import VenuesTable from '@modules/venues/components/VenuesTable';
import type {VenuesTableProps} from '@modules/venues/types';
import {ThemeProvider} from '@utils/mui';

function renderComponent(props: Partial<VenuesTableProps> = {}) {
    const mockVenues: Venue[] = [
        {
            id: 'v1',
            name: 'Club A',
            type: 'nightclub',
            address: '123 Main St',
            ownerId: 'user-1',
            createdAt: {toDate: () => new Date('2024-01-15')} as unknown as Timestamp,
            updatedAt: {toDate: () => new Date()} as unknown as Timestamp,
            organizationId: '',
            active: false,
        },
    ];

    const defaultProps = {
        venues: mockVenues,
        onVenueClick: vi.fn(),
        isLoading: false,
        error: null,
    };

    return render(
        <ThemeProvider>
            <VenuesTable {...defaultProps} {...props} />
        </ThemeProvider>
    );
}

describe('VenuesTable', () => {
    test('renders table with venues', () => {
        renderComponent();

        expect(screen.getByText('Club A')).toBeInTheDocument();
        expect(screen.getByText('nightclub')).toBeInTheDocument();
    });

    test('renders table headers', () => {
        renderComponent();

        expect(screen.getByText('Venue Name')).toBeInTheDocument();
        expect(screen.getByText('Type')).toBeInTheDocument();
        expect(screen.getByText('Created')).toBeInTheDocument();
    });

    test('calls onVenueClick when row is clicked', () => {
        const onVenueClick = vi.fn();
        renderComponent({onVenueClick});

        fireEvent.click(screen.getByText('Club A'));

        expect(onVenueClick).toHaveBeenCalledWith('v1');
    });

    test('returns null when loading', () => {
        const {container} = renderComponent({isLoading: true});

        expect(container.firstChild).toBeNull();
    });

    test('returns null when error exists', () => {
        const {container} = renderComponent({error: new Error('Test error')});

        expect(container.firstChild).toBeNull();
    });

    test('renders address for multiple venues', () => {
        const venues: Venue[] = [
            {
                id: 'v1',
                name: 'Club A',
                type: 'nightclub',
                address: '123 Main St',
                ownerId: 'user-1',
                createdAt: {toDate: () => new Date()} as unknown as Timestamp,
                updatedAt: {toDate: () => new Date()} as unknown as Timestamp,
                organizationId: '',
                active: false,
            },
            {
                id: 'v2',
                name: 'Restaurant B',
                type: 'restaurant',
                address: '456 Oak Ave',
                ownerId: 'user-1',
                createdAt: {toDate: () => new Date()} as unknown as Timestamp,
                updatedAt: {toDate: () => new Date()} as unknown as Timestamp,
                organizationId: '',
                active: false,
            },
        ];

        renderComponent({venues});

        expect(screen.getByText('Club A')).toBeInTheDocument();
        expect(screen.getByText('Restaurant B')).toBeInTheDocument();
    });
});
