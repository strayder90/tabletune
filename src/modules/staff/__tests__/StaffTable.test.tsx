import {describe, expect, test, vi} from 'vitest';
import {fireEvent, render, screen} from '@testing-library/react';

import {formatDateTime} from '@utils/date-utils';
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
        venueIds: ['venue-1'],
        venueNames: ['Luminus Vienna'],
        status: 'active',
        createdAt: '2026-03-01T12:00:00.000Z',
        updatedAt: '2026-03-01T14:30:00.000Z',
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
        venueIds: ['venue-2'],
        venueNames: ['Luminus Downtown'],
        status: 'pending',
        createdAt: '2026-02-15T09:00:00.000Z',
        updatedAt: '2026-02-15T09:00:00.000Z',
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
        venueIds: ['venue-3'],
        venueNames: ['Luminus Rooftop'],
        status: 'disabled',
        createdAt: '2026-04-10T08:00:00.000Z',
        updatedAt: '2026-04-10T08:00:00.000Z',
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
        expect(screen.getByText('Venues')).toBeInTheDocument();
        expect(screen.queryByText('Venue')).not.toBeInTheDocument();
        expect(screen.getByText('Status')).toBeInTheDocument();
        expect(screen.getByText('Created at')).toBeInTheDocument();
        expect(screen.getByText('Updated at')).toBeInTheDocument();
        expect(screen.queryByText('Email')).not.toBeInTheDocument();
        expect(screen.queryByText('Created by')).not.toBeInTheDocument();
        expect(screen.queryByText('Updated by')).not.toBeInTheDocument();
    });

    test('renders dash when venueNames is missing', () => {
        const staffWithoutVenue: StaffMember[] = [
            {
                id: 'staff-4',
                firstName: 'No',
                lastName: 'Venue',
                email: 'no@luminus.org',
                role: 'manager',
                organizationId: 'org-1',
                venueIds: ['venue-x'],
                venueNames: undefined,
                status: 'active',
                createdAt: '2026-01-01T10:00:00.000Z',
                updatedAt: '2026-01-01T10:00:00.000Z',
                createdBy: 'admin-1',
                updatedBy: 'admin-1',
            },
        ];

        renderComponent({staff: staffWithoutVenue});

        expect(screen.getByText('—')).toBeInTheDocument();
    });

    test('joins multiple venue names with a comma', () => {
        const staffMultiVenue: StaffMember[] = [
            {
                id: 'staff-5',
                firstName: 'Multi',
                lastName: 'Venue',
                email: 'multi@luminus.org',
                role: 'manager',
                organizationId: 'org-1',
                venueIds: ['venue-1', 'venue-2'],
                venueNames: ['Luminus Vienna', 'Luminus Downtown'],
                status: 'active',
                createdAt: '2026-01-01T10:00:00.000Z',
                updatedAt: '2026-01-01T10:00:00.000Z',
                createdBy: 'admin-1',
                updatedBy: 'admin-1',
            },
        ];

        renderComponent({staff: staffMultiVenue});

        expect(screen.getByText('Luminus Vienna, Luminus Downtown')).toBeInTheDocument();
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

    test('renders formatted dates', () => {
        renderComponent();

        // Dates formatted as DD/MM/YYYY HH:mm — use formatDateTime to compute expected (timezone-safe)
        const mariaCreated = formatDateTime('2026-03-01T12:00:00.000Z');
        const mariaUpdated = formatDateTime('2026-03-01T14:30:00.000Z');
        const johnDate = formatDateTime('2026-02-15T09:00:00.000Z');
        const sarahDate = formatDateTime('2026-04-10T08:00:00.000Z');

        expect(screen.getByText(mariaCreated)).toBeInTheDocument();
        expect(screen.getByText(mariaUpdated)).toBeInTheDocument();
        // john and sarah have same createdAt/updatedAt — appears twice
        expect(screen.getAllByText(johnDate)).toHaveLength(2);
        expect(screen.getAllByText(sarahDate)).toHaveLength(2);
    });

    test('calls onViewDetails when row is clicked', () => {
        const onViewDetails = vi.fn();
        render(
            <ThemeProvider>
                <StaffTable staff={mockStaff} onViewDetails={onViewDetails} />
            </ThemeProvider>
        );

        fireEvent.click(screen.getByText('Maria Schmidt'));
        expect(onViewDetails).toHaveBeenCalledTimes(1);
        expect(onViewDetails).toHaveBeenCalledWith(mockStaff[0]);
    });
});
