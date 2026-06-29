import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import EventFormDialog from '@modules/events/components/EventFormDialog';

const mockUseFloorMapsByOwner = vi.fn();

vi.mock('@/hooks/floors.hooks', () => ({
    useFloorMapsByOwner: (...args: unknown[]) => mockUseFloorMapsByOwner(...args),
}));

const mockVenues = [
    {id: 'venue-1', name: 'Main Hall'},
    {id: 'venue-2', name: 'VIP Room'},
];

const mockEvent = {
    id: 'evt-1',
    organizationId: 'org-1',
    venueId: 'venue-1',
    name: 'Test Night',
    description: 'A great event',
    startDate: '2026-06-15T20:00:00',
    endDate: '2026-06-16T02:00:00',
    floorMapSnapshotId: null,
    status: 'published' as const,
    category: 'concert' as const,
    visibility: 'public' as const,
    capacity: {min: 50, max: 200},
    contactEmail: '',
    contactPhone: '',
    externalUrl: '',
    tags: ['VIP'],
    coverImageUrl: '',
    createdAt: '2026-01-01T00:00:00',
    updatedAt: '2026-01-01T00:00:00',
};

function renderDialog(props: Partial<React.ComponentProps<typeof EventFormDialog>> = {}) {
    const defaultProps = {
        open: true,
        event: null,
        isSubmitting: false,
        venues: mockVenues,
        ownerId: 'user-1',
        onSubmit: vi.fn(),
        onClose: vi.fn(),
    };

    return render(
        <ThemeProvider>
            <EventFormDialog {...defaultProps} {...props} />
        </ThemeProvider>
    );
}

describe('EventFormDialog', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        window.confirm = vi.fn().mockReturnValue(true) as (message?: string) => boolean;
        mockUseFloorMapsByOwner.mockReturnValue({data: []});
    });

    test('renders in create mode', () => {
        renderDialog();

        expect(screen.getByText('Create New Event')).toBeInTheDocument();
        expect(screen.getByText('Create Event')).toBeInTheDocument();
        expect(screen.queryByText('Delete Event')).not.toBeInTheDocument();
    });

    test('renders in edit mode with delete button', () => {
        const onDelete = vi.fn();

        renderDialog({event: mockEvent, onDelete});

        expect(screen.getByText('Edit Event')).toBeInTheDocument();
        expect(screen.getByText('Save Changes')).toBeInTheDocument();
        expect(screen.getByText('Delete Event')).toBeInTheDocument();
    });

    test('calls onClose when cancel is clicked', () => {
        const onClose = vi.fn();
        renderDialog({onClose});

        const cancelButton = screen.getByText('Cancel');
        fireEvent.click(cancelButton);

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('renders compact section headers', () => {
        renderDialog();

        expect(screen.getByText('General Information')).toBeInTheDocument();
        expect(screen.getByText('Schedule')).toBeInTheDocument();
        expect(screen.getByText('Capacity')).toBeInTheDocument();
        expect(screen.getByText('Additional Settings')).toBeInTheDocument();
        // Location section removed — verify it does NOT appear
        expect(screen.queryByText('Location')).not.toBeInTheDocument();
        // Cover image upload zone should be visible
        expect(screen.getByText('Drop image here or click to browse')).toBeInTheDocument();
        expect(screen.getByText('Floor Plan')).toBeInTheDocument();
    });

    test('renders event name in edit mode title', () => {
        renderDialog({event: mockEvent});
        expect(screen.getByText(/Update details for/)).toBeInTheDocument();
    });

    test('shows linear progress when submitting', () => {
        renderDialog({isSubmitting: true});

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.getByText('Saving...')).toBeInTheDocument();
    });

    test('shows close icon button', () => {
        const onClose = vi.fn();
        renderDialog({onClose});

        const closeButton = screen.getByTestId('CloseIcon');
        fireEvent.click(closeButton);

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('disables submit button when submitting', () => {
        renderDialog({isSubmitting: true});

        const submitButton = screen.getByText('Saving...').closest('button');
        expect(submitButton).toBeDisabled();
    });

    test('renders event name input', () => {
        renderDialog();

        const nameInput = screen.getByRole('textbox', {name: /event name/i});
        expect(nameInput).toBeInTheDocument();
    });

    test('calls onClose via close icon when not dirty', () => {
        const onClose = vi.fn();
        renderDialog({onClose});

        const closeButton = screen.getByTestId('CloseIcon');
        fireEvent.click(closeButton);

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('shows Cancel and Create Event buttons in create mode', () => {
        renderDialog();

        expect(screen.getByText('Cancel')).toBeInTheDocument();
        expect(screen.getByText('Create Event')).toBeInTheDocument();
    });

    test('does not show delete button in create mode', () => {
        renderDialog();

        expect(screen.queryByText('Delete Event')).not.toBeInTheDocument();
    });

    test('shows Deleting... text when isDeleting in edit mode', () => {
        const onDelete = vi.fn();
        renderDialog({event: mockEvent, onDelete, isDeleting: true});

        expect(screen.getByText('Deleting...')).toBeInTheDocument();
    });

    test('renders floor map radio options when floor maps exist', () => {
        mockUseFloorMapsByOwner.mockReturnValue({
            data: [{id: 'fm-1', name: 'Main Floor'}, {id: 'fm-2', name: 'VIP Floor'}],
        });

        renderDialog();

        expect(screen.getByLabelText('None')).toBeInTheDocument();
        expect(screen.getByLabelText('Main Floor')).toBeInTheDocument();
        expect(screen.getByLabelText('VIP Floor')).toBeInTheDocument();
    });
});
