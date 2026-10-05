import React from 'react';
import {render, screen, fireEvent} from '@testing-library/react';
import {describe, expect, test, vi} from 'vitest';

import type {Venue} from '@/types/firestore';
import VenuesTable from '@modules/venues/components/VenuesTable';
import type {VenuesTableProps} from '@modules/venues/types';
import {formatDateTime} from '@utils/date-utils';
import {ThemeProvider} from '@utils/mui';

function renderComponent(props: Partial<VenuesTableProps> = {}) {
    const mockVenues: Venue[] = [
        {
            id: 'v1',
            name: 'Club A',
            type: 'nightclub',
            address: '123 Main St',
            ownerId: 'user-1',
            createdAt: '2024-01-15T10:30:00Z',
            updatedAt: '2026-06-18T09:00:00Z',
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
        expect(screen.getByText('Created at')).toBeInTheDocument();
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

    test('renders formatted created date and updated date for changed venue', () => {
        renderComponent();

        // Compute expected via shared formatter (timezone-safe self-computed expectation)
        expect(screen.getByText(formatDateTime('2024-01-15T10:30:00Z'))).toBeInTheDocument();
        expect(screen.getByText(formatDateTime('2026-06-18T09:00:00Z'))).toBeInTheDocument();
    });

    test('renders dash for updated date when createdAt equals updatedAt', () => {
        const venues: Venue[] = [
            {
                id: 'v1',
                name: 'Club A',
                type: 'nightclub',
                address: '123 Main St',
                ownerId: 'user-1',
                createdAt: '2026-06-18T09:00:00Z',
                updatedAt: '2026-06-18T09:00:00Z',
                organizationId: '',
                active: false,
            },
        ];

        renderComponent({venues});

        // Created column shows formatted date exactly once (updated column shows "—")
        expect(screen.getAllByText(formatDateTime('2026-06-18T09:00:00Z'))).toHaveLength(1);
        expect(screen.getByText('—')).toBeInTheDocument();
    });

    test('renders and invokes edit button when onEditVenue provided', () => {
        const onEditVenue = vi.fn();
        renderComponent({onEditVenue});

        const editButton = screen.getByRole('button', {name: /edit venue/i});
        expect(editButton).toBeInTheDocument();

        fireEvent.click(editButton);

        expect(onEditVenue).toHaveBeenCalledWith(expect.objectContaining({id: 'v1'}));
    });

    // ── H3: ownership is ANDed on top of the `venues` UPDATE bit ──
    //
    // The Firestore rules require `resource.data.ownerId == request.auth.uid`,
    // so a non-owner's Edit button would open a form whose Save the rules
    // refuse. The page passes the ownership predicate down; the row is withheld
    // when it evaluates false.

    /** Two venues owned by different users. */
    function twoOwnerVenues(): Venue[] {
        const base = {
            type: 'nightclub',
            address: '123 Main St',
            createdAt: '2026-06-18T09:00:00Z',
            updatedAt: '2026-06-18T09:00:00Z',
            organizationId: 'org-1',
            active: false,
        };

        return [
            {...base, id: 'v1', name: 'Mine', ownerId: 'user-1'},
            {...base, id: 'v2', name: 'Theirs', ownerId: 'user-2'},
        ];
    }

    test('given the ownership predicate allows a row, when rendered, then Edit is shown', () => {
        renderComponent({
            venues: twoOwnerVenues(),
            onEditVenue: vi.fn(),
            canEditVenue: (venue) => venue.ownerId === 'user-1',
        });

        // Only the owned row gets the affordance — one button, not two
        const editButtons = screen.getAllByRole('button', {name: /edit venue/i});
        expect(editButtons).toHaveLength(1);
    });

    test('given the ownership predicate denies every row, when rendered, then Edit is withheld', () => {
        renderComponent({
            venues: twoOwnerVenues(),
            onEditVenue: vi.fn(),
            canEditVenue: () => false,
        });

        expect(screen.queryByRole('button', {name: /edit venue/i})).not.toBeInTheDocument();
    });

    test('given no ownership predicate, when rendered, then Edit stays on every row', () => {
        // Omitted ⇒ backward-compatible: the caller has not opted into
        // per-row ownership filtering.
        renderComponent({venues: twoOwnerVenues(), onEditVenue: vi.fn()});

        expect(screen.getAllByRole('button', {name: /edit venue/i})).toHaveLength(2);
    });

    test('given no edit callback, when the ownership predicate allows, then Edit is still withheld', () => {
        // The predicate can only withhold, never grant — the bit is the outer gate.
        renderComponent({
            venues: twoOwnerVenues(),
            canEditVenue: () => true,
        });

        expect(screen.queryByRole('button', {name: /edit venue/i})).not.toBeInTheDocument();
    });

    test('falls back to neutral color chip for unknown venue type', () => {
        renderComponent({
            venues: [{
                id: 'v1',
                name: 'Club A',
                type: 'unknown-type' as never,
                address: '123 Main St',
                ownerId: 'user-1',
                createdAt: '2024-01-15T10:30:00Z',
                updatedAt: '2026-06-18T09:00:00Z',
                organizationId: '',
                active: false,
            }],
        });

        expect(screen.getByText('unknown-type')).toBeInTheDocument();
    });

    test('renders active status dot text for active venue', () => {
        renderComponent({
            venues: [{
                id: 'v1',
                name: 'Club A',
                type: 'nightclub',
                address: '123 Main St',
                ownerId: 'user-1',
                createdAt: '2024-01-15T10:30:00Z',
                updatedAt: '2026-06-18T09:00:00Z',
                organizationId: '',
                active: true,
            }],
        });

        // ActiveDot renders with success color — no crash, row still present
        expect(screen.getByText('Club A')).toBeInTheDocument();
    });

    test('renders address for multiple venues', () => {
        const venues: Venue[] = [
            {
                id: 'v1',
                name: 'Club A',
                type: 'nightclub',
                address: '123 Main St',
                ownerId: 'user-1',
                createdAt: '2026-06-18T09:00:00Z',
                updatedAt: '2026-06-18T09:00:00Z',
                organizationId: '',
                active: false,
            },
            {
                id: 'v2',
                name: 'Restaurant B',
                type: 'restaurant',
                address: '456 Oak Ave',
                ownerId: 'user-1',
                createdAt: '2026-06-18T09:00:00Z',
                updatedAt: '2026-06-18T09:00:00Z',
                organizationId: '',
                active: false,
            },
        ];

        renderComponent({venues});

        expect(screen.getByText('Club A')).toBeInTheDocument();
        expect(screen.getByText('Restaurant B')).toBeInTheDocument();
    });
});
