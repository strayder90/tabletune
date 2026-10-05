import React from 'react';
import {render, screen, fireEvent} from '@testing-library/react';
import {describe, expect, test, vi} from 'vitest';

import type {Venue} from '@/types/firestore';
import VenueCard from '@modules/venues/components/VenueCard';
import type {VenueCardProps} from '@modules/venues/types';
import {formatDateTime} from '@utils/date-utils';
import {ThemeProvider} from '@utils/mui';

const CREATED_AT = '2024-01-15T10:30:00Z';
const UPDATED_AT = '2026-06-18T09:00:00Z';

function createMockVenue(overrides: Partial<Venue> = {}): Venue {
    return {
        id: 'v1',
        name: 'Club A',
        type: 'nightclub',
        address: '123 Main St',
        ownerId: 'user-1',
        organizationId: '',
        active: false,
        createdAt: CREATED_AT,
        updatedAt: UPDATED_AT,
        ...overrides,
    };
}

function renderComponent(props: Partial<VenueCardProps> = {}) {
    const defaultProps = {
        venue: createMockVenue(),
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

    test('renders formatted created date', () => {
        renderComponent();

        // Compute expected via shared formatter (timezone-safe self-computed expectation)
        expect(screen.getByText(`Created ${formatDateTime(CREATED_AT)}`)).toBeInTheDocument();
    });

    test('renders formatted updated date when updatedAt differs from createdAt', () => {
        renderComponent();

        expect(screen.getByText(`Updated ${formatDateTime(UPDATED_AT)}`)).toBeInTheDocument();
    });

    test('hides updated line when createdAt equals updatedAt', () => {
        renderComponent({
            venue: createMockVenue({createdAt: CREATED_AT, updatedAt: CREATED_AT}),
        });

        expect(screen.getByText(`Created ${formatDateTime(CREATED_AT)}`)).toBeInTheDocument();
        expect(screen.queryByText(/^Updated/)).not.toBeInTheDocument();
    });

    test('falls back to neutral color for unknown venue type', () => {
        renderComponent({
            venue: createMockVenue({type: 'unknown-type' as never}),
        });

        expect(screen.getByText('unknown-type')).toBeInTheDocument();
    });

    test('renders and invokes edit button when onEditVenue provided', () => {
        const onEditVenue = vi.fn();
        renderComponent({onEditVenue});

        const editButton = screen.getByRole('button', {name: /edit venue/i});
        expect(editButton).toBeInTheDocument();

        fireEvent.click(editButton);

        expect(onEditVenue).toHaveBeenCalledWith(createMockVenue());
    });

    // ── H3: the mobile card mirrors the table's ownership check ──

    test('given the ownership predicate allows the venue, when rendered, then Edit is shown', () => {
        renderComponent({onEditVenue: vi.fn(), canEditVenue: (venue) => venue.ownerId === 'user-1'});

        expect(screen.getByRole('button', {name: /edit venue/i})).toBeInTheDocument();
    });

    test('given the ownership predicate denies the venue, when rendered, then Edit is withheld', () => {
        renderComponent({onEditVenue: vi.fn(), canEditVenue: () => false});

        expect(screen.queryByRole('button', {name: /edit venue/i})).not.toBeInTheDocument();
    });

    test('given no ownership predicate, when rendered, then Edit stays', () => {
        renderComponent({onEditVenue: vi.fn()});

        expect(screen.getByRole('button', {name: /edit venue/i})).toBeInTheDocument();
    });

    test('given the ownership predicate allows, when no edit callback exists, then Edit is still withheld', () => {
        renderComponent({canEditVenue: () => true});

        expect(screen.queryByRole('button', {name: /edit venue/i})).not.toBeInTheDocument();
    });

    test('calls onSelectClick when card body is clicked', () => {
        const onSelectClick = vi.fn();
        const {container} = renderComponent({onSelectClick});

        fireEvent.click(container.querySelector('.MuiCard-root')!);

        expect(onSelectClick).toHaveBeenCalledWith('v1');
    });

    test('renders active dot for active venue', () => {
        renderComponent({
            venue: createMockVenue({active: true}),
        });

        expect(screen.getByText('Active')).toBeInTheDocument();
    });

    test('renders divider between status row and action row in DOM order', () => {
        renderComponent({
            venue: createMockVenue({active: true}),
        });

        const statusText = screen.getByText('Active');
        const divider = screen.getByRole('separator');
        const button = screen.getByRole('button', {name: /choose venue/i});

        expect(divider).toBeInTheDocument();
        // DOM order: status text → divider → Choose Venue button
        expect(statusText.compareDocumentPosition(divider)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
        expect(divider.compareDocumentPosition(button)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });
});
