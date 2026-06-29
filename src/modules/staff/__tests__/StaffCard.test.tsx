import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import StaffCard from '@modules/staff/components/StaffCard';
import type {StaffMember} from '@modules/staff/types';

const mockMember: StaffMember = {
    id: 'staff-1',
    firstName: 'Maria',
    lastName: 'Schmidt',
    email: 'maria@luminus.org',
    role: 'manager',
    organizationId: 'org-1',
    venueId: 'venue-1',
    venueName: 'Luminus Vienna',
    status: 'active',
    createdAt: '01/03/2026',
    updatedAt: '01/03/2026',
    createdBy: 'admin-1',
    updatedBy: 'admin-1',
};

const mockMemberPending: StaffMember = {
    ...mockMember,
    id: 'staff-2',
    firstName: 'John',
    lastName: 'Weber',
    email: 'john@luminus.org',
    role: 'hostess',
    venueName: 'Luminus Downtown',
    status: 'pending' as const,
    updatedAt: '15/02/2026',
};

const mockMemberDisabled: StaffMember = {
    ...mockMember,
    id: 'staff-3',
    firstName: 'Sarah',
    lastName: 'Chen',
    email: 'sarah@luminus.org',
    role: 'staff' as const,
    venueName: 'Luminus Rooftop',
    status: 'disabled' as const,
    updatedAt: '10/04/2026',
};

const mockMemberNoVenue: StaffMember = {
    ...mockMember,
    id: 'staff-4',
    firstName: 'No',
    lastName: 'Venue',
    email: 'no@venue.com',
    role: 'staff' as const,
    venueName: undefined,
    status: 'active' as const,
};

function renderComponent(member: StaffMember = mockMember) {
    const onEdit = vi.fn();
    const onViewDetails = vi.fn();

    return {
        onEdit,
        onViewDetails,
        ...render(
            <ThemeProvider>
                <StaffCard member={member} onEdit={onEdit} onViewDetails={onViewDetails} />
            </ThemeProvider>
        ),
    };
}

describe('StaffCard', () => {
    test('renders member name and role', () => {
        renderComponent();

        expect(screen.getByText('Maria Schmidt')).toBeInTheDocument();
        expect(screen.getByText('Manager')).toBeInTheDocument();
    });

    test('renders avatar with initials', () => {
        renderComponent();

        // Avatar should show "MS" for Maria Schmidt
        expect(screen.getByText('MS')).toBeInTheDocument();
    });

    test('renders avatar initials for different names', () => {
        renderComponent(mockMemberPending);

        // Should show "JW" for John Weber
        expect(screen.getByText('JW')).toBeInTheDocument();
    });

    test('renders email and venue name with icons', () => {
        renderComponent();

        expect(screen.getByText('maria@luminus.org')).toBeInTheDocument();
        expect(screen.getByText('Luminus Vienna')).toBeInTheDocument();
    });

    test('renders active status indicator', () => {
        renderComponent();

        expect(screen.getByText('Active')).toBeInTheDocument();
    });

    test('renders pending status indicator', () => {
        renderComponent(mockMemberPending);

        expect(screen.getByText('Pending')).toBeInTheDocument();
    });

    test('renders disabled status indicator', () => {
        renderComponent(mockMemberDisabled);

        expect(screen.getByText('Disabled')).toBeInTheDocument();
    });

    test('renders dash when venueName is missing', () => {
        renderComponent(mockMemberNoVenue);

        expect(screen.getByText('—')).toBeInTheDocument();
    });

    test('does not render date footer (old behavior removed)', () => {
        renderComponent();

        // The updatedAt date string should NOT appear in the card
        // since the date footer was removed
        expect(screen.queryByText('01/03/2026')).not.toBeInTheDocument();
    });

    test('calls onEdit when card is clicked', () => {
        const {onEdit} = renderComponent();

        const card = screen.getByText('Maria Schmidt').closest('.MuiCard-root');
        expect(card).toBeInTheDocument();

        if (card) {
            fireEvent.click(card);
        }

        expect(onEdit).toHaveBeenCalledWith(mockMember);
        expect(onEdit).toHaveBeenCalledTimes(1);
    });

    test('renders View Details button', () => {
        renderComponent();

        expect(screen.getByRole('button', {name: /view details/i})).toBeInTheDocument();
    });

    test('calls onViewDetails when View Details is clicked (with stopPropagation)', () => {
        const {onEdit, onViewDetails} = renderComponent();

        const viewDetailsBtn = screen.getByRole('button', {name: /view details/i});
        fireEvent.click(viewDetailsBtn);

        // onViewDetails should be called with the member
        expect(onViewDetails).toHaveBeenCalledWith(mockMember);
        expect(onViewDetails).toHaveBeenCalledTimes(1);

        // onEdit should NOT be called (stopPropagation prevents card click)
        expect(onEdit).not.toHaveBeenCalled();
    });

    test('renders all member details for different roles', () => {
        renderComponent(mockMemberPending);

        expect(screen.getByText('John Weber')).toBeInTheDocument();
        expect(screen.getByText('Hostess')).toBeInTheDocument();
        expect(screen.getByText('john@luminus.org')).toBeInTheDocument();
        expect(screen.getByText('Luminus Downtown')).toBeInTheDocument();
        expect(screen.getByText('Pending')).toBeInTheDocument();
    });
});
