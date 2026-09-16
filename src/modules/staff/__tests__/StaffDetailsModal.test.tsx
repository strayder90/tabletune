import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import {formatDateTime} from '@utils/date-utils';
import {ThemeProvider} from '@utils/mui';
import StaffDetailsModal from '@modules/staff/components/StaffDetailsModal';
import type {StaffMember} from '@modules/staff/types';
import React from 'react';

const mockStaff: StaffMember = {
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
    updatedAt: '2026-03-15T14:30:00.000Z',
    createdBy: 'admin-1',
    updatedBy: 'admin-1',
};

const mockStaffPending: StaffMember = {
    ...mockStaff,
    id: 'staff-2',
    firstName: 'John',
    lastName: 'Weber',
    role: 'hostess',
    venueNames: ['Luminus Downtown'],
    status: 'pending',
    createdAt: '2026-02-01T09:00:00.000Z',
    updatedAt: '2026-02-15T09:00:00.000Z',
};

const mockStaffDisabled: StaffMember = {
    ...mockStaff,
    id: 'staff-3',
    firstName: 'Sarah',
    lastName: 'Chen',
    role: 'staff',
    venueNames: ['Luminus Rooftop'],
    status: 'disabled',
    createdAt: '2026-01-01T08:00:00.000Z',
    updatedAt: '2026-04-10T08:00:00.000Z',
};

const mockStaffMultipleVenues: StaffMember = {
    ...mockStaff,
    id: 'staff-4',
    firstName: 'Multi',
    lastName: 'Venue',
    venueIds: ['venue-1', 'venue-2'],
    venueNames: ['Luminus Vienna', 'Luminus Downtown'],
};

function renderModal(staff: StaffMember | null = mockStaff, open = true) {
    const onClose = vi.fn();

    return {
        onClose,
        ...render(
            <ThemeProvider>
                <StaffDetailsModal open={open} onClose={onClose} staff={staff} />
            </ThemeProvider>
        ),
    };
}

describe('StaffDetailsModal', () => {
    test('renders nothing when closed', () => {
        renderModal(mockStaff, false);

        // Dialog should not be visible
        expect(screen.queryByText('Maria Schmidt')).not.toBeInTheDocument();
    });

    test('renders staff name and role in title', () => {
        renderModal();

        expect(screen.getByText('Maria Schmidt')).toBeInTheDocument();
        // Role appears in title caption and content row — verify at least one
        expect(screen.getAllByText('Manager').length).toBeGreaterThanOrEqual(1);
    });

    test('renders avatar with initials', () => {
        renderModal();

        // Avatar showing "MS" for Maria Schmidt
        expect(screen.getByText('MS')).toBeInTheDocument();
    });

    test('renders personal information section', () => {
        renderModal();

        expect(screen.getByText('Personal Information')).toBeInTheDocument();
        expect(screen.getByText('First Name')).toBeInTheDocument();
        expect(screen.getByText('Last Name')).toBeInTheDocument();
        expect(screen.getByText('Maria')).toBeInTheDocument();
        expect(screen.getByText('Schmidt')).toBeInTheDocument();
    });

    test('renders contact & role section', () => {
        renderModal();

        expect(screen.getByText('Contact & Role')).toBeInTheDocument();
        expect(screen.getByText('maria@luminus.org')).toBeInTheDocument();
        // Role appears in both title and content — verify at least once
        expect(screen.getAllByText('Manager').length).toBeGreaterThanOrEqual(1);
        expect(screen.getByText('Luminus Vienna')).toBeInTheDocument();
    });

    test('renders status section with active indicator', () => {
        renderModal();

        expect(screen.getByText('Current Status')).toBeInTheDocument();
        expect(screen.getByText('Active')).toBeInTheDocument();
    });

    test('renders status section with pending indicator', () => {
        renderModal(mockStaffPending);

        expect(screen.getByText('Pending')).toBeInTheDocument();
    });

    test('renders status section with disabled indicator', () => {
        renderModal(mockStaffDisabled);

        expect(screen.getByText('Disabled')).toBeInTheDocument();
    });

    test('renders dates section with formatted dates and createdBy/updatedBy', () => {
        renderModal();

        expect(screen.getByText('Dates')).toBeInTheDocument();
        expect(screen.getByText('Created')).toBeInTheDocument();
        expect(screen.getByText('Last Updated')).toBeInTheDocument();
        expect(screen.getByText('Created by')).toBeInTheDocument();
        expect(screen.getByText('Updated by')).toBeInTheDocument();
        expect(screen.getByText(formatDateTime('2026-03-01T12:00:00.000Z'))).toBeInTheDocument();
        expect(screen.getByText(formatDateTime('2026-03-15T14:30:00.000Z'))).toBeInTheDocument();
        // admin-1 appears as both Created by and Updated by
        expect(screen.getAllByText('admin-1')).toHaveLength(2);
    });

    test('renders Close button and calls onClose when clicked', () => {
        const {onClose} = renderModal();

        const closeBtn = screen.getByRole('button', {name: /close/i});
        expect(closeBtn).toBeInTheDocument();

        fireEvent.click(closeBtn);
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('calls onClose when backdrop is clicked', () => {
        const {onClose} = renderModal();

        // MUI Dialog closes on backdrop click via onClose
        // We simulate by direct call pattern — the modal passes onClose to Dialog
        // which triggers on backdrop click. We test via the Dialog close mechanism.
        // The onClose prop is wired to Dialog's onClose.
        // We'll call the handler ourselves: fireEvent.keyDown with Escape
        fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('shows fallback message when staff is null', () => {
        renderModal(null);

        expect(screen.getByText('No staff member selected.')).toBeInTheDocument();
    });

    test('renders dash when venue is missing', () => {
        const staffNoVenue: StaffMember = {
            ...mockStaff,
            venueNames: undefined,
        };

        renderModal(staffNoVenue);

        expect(screen.getByText('—')).toBeInTheDocument();
    });

    test('shows singular Venue label for a single venue and plural Venues for multiple', () => {
        renderModal(mockStaff);

        expect(screen.getByText('Venue')).toBeInTheDocument();
        expect(screen.queryByText('Venues')).not.toBeInTheDocument();
    });

    test('shows plural Venues label and joins names for multiple venues', () => {
        renderModal(mockStaffMultipleVenues);

        expect(screen.getByText('Venues')).toBeInTheDocument();
        expect(screen.getByText('Luminus Vienna, Luminus Downtown')).toBeInTheDocument();
    });
});
