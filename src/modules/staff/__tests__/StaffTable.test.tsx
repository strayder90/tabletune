import {describe, expect, test} from 'vitest';
import {render, screen} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import StaffTable from '@modules/staff/components/StaffTable';
import type {StaffMember} from '@modules/staff/types';
import React from 'react';

const mockStaff: StaffMember[] = [
    {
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
    },
    {
        id: 'staff-2',
        firstName: 'John',
        lastName: 'Weber',
        email: 'john@luminus.org',
        role: 'hostess',
        organizationId: 'org-1',
        venueId: 'venue-2',
        venueName: 'Luminus Downtown',
        status: 'pending',
        createdAt: '15/02/2026',
        updatedAt: '15/02/2026',
        createdBy: 'admin-1',
        updatedBy: 'admin-1',
    },
    {
        id: 'staff-3',
        firstName: 'Sarah',
        lastName: 'Chen',
        email: 'sarah@luminus.org',
        role: 'staff',
        organizationId: 'org-1',
        venueId: 'venue-3',
        venueName: 'Luminus Rooftop',
        status: 'disabled',
        createdAt: '10/04/2026',
        updatedAt: '10/04/2026',
        createdBy: 'admin-1',
        updatedBy: 'admin-1',
    },
];

function renderComponent(props: {staff?: StaffMember[]} = {}) {
    const defaultProps = {
        staff: mockStaff,
    };

    return render(
        <ThemeProvider>
            <StaffTable {...defaultProps} {...props} />
        </ThemeProvider>
    );
}

describe('StaffTable', () => {
    test('renders all staff members', () => {
        renderComponent();

        expect(screen.getByText('Maria Schmidt')).toBeInTheDocument();
        expect(screen.getByText('John Weber')).toBeInTheDocument();
        expect(screen.getByText('Sarah Chen')).toBeInTheDocument();
    });

    test('renders role labels', () => {
        renderComponent();

        expect(screen.getByText('Manager')).toBeInTheDocument();
        expect(screen.getByText('Hostess')).toBeInTheDocument();
        expect(screen.getByText('Staff')).toBeInTheDocument();
    });

    test('renders status indicators', () => {
        renderComponent();

        expect(screen.getByText('Active')).toBeInTheDocument();
        expect(screen.getByText('Pending')).toBeInTheDocument();
        expect(screen.getByText('Disabled')).toBeInTheDocument();
    });

    test('renders venue names', () => {
        renderComponent();

        expect(screen.getByText('Luminus Vienna')).toBeInTheDocument();
        expect(screen.getByText('Luminus Downtown')).toBeInTheDocument();
        expect(screen.getByText('Luminus Rooftop')).toBeInTheDocument();
    });

    test('renders header columns', () => {
        renderComponent();

        expect(screen.getByText('Name')).toBeInTheDocument();
        expect(screen.getByText('Role')).toBeInTheDocument();
        expect(screen.getByText('Status')).toBeInTheDocument();
        expect(screen.getByText('Created at')).toBeInTheDocument();
        expect(screen.getByText('Updated at')).toBeInTheDocument();
        expect(screen.getByText('Created by')).toBeInTheDocument();
        expect(screen.getByText('Updated by')).toBeInTheDocument();
    });

    test('renders dash when venueName is missing', () => {
        const staffWithoutVenue: StaffMember[] = [
            {
                id: 'staff-4',
                firstName: 'No',
                lastName: 'Venue',
                email: 'no@luminus.org',
                role: 'manager',
                organizationId: 'org-1',
                venueId: 'venue-x',
                venueName: undefined,
                status: 'active',
                createdAt: '01/01/2026',
                updatedAt: '01/01/2026',
                createdBy: 'admin-1',
                updatedBy: 'admin-1',
            },
        ];

        renderComponent({staff: staffWithoutVenue});

        expect(screen.getByText('—')).toBeInTheDocument();
    });

    test('renders edit icon buttons', () => {
        renderComponent();

        const editButtons = screen.getAllByRole('button', {name: /edit user/i});
        expect(editButtons).toHaveLength(3);
    });

    test('renders empty staff list', () => {
        renderComponent({staff: []});

        // Should still render the table with headers but no body rows
        expect(screen.getByText('Name')).toBeInTheDocument();
        // Table body should be empty
        const tableRows = screen.getAllByRole('row');
        // header row is 1, body rows should be 0
        expect(tableRows).toHaveLength(1);
    });

    test('renders emails and created dates', () => {
        renderComponent();

        expect(screen.getByText('maria@luminus.org')).toBeInTheDocument();
        // Dates appear in both Created At and Updated At columns — use getAllByText
        expect(screen.getAllByText('01/03/2026').length).toBeGreaterThanOrEqual(1);
        expect(screen.getAllByText('15/02/2026').length).toBeGreaterThanOrEqual(1);
    });
});
