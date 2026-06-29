import React from 'react';
import {render, screen, fireEvent} from '@testing-library/react';
import {describe, expect, test, vi, beforeEach} from 'vitest';

import type {FloorMap} from '@/types/firestore';
import DeleteFloorMapDialog from '@modules/floors/components/DeleteFloorMapDialog';
import type {DeleteFloorMapDialogProps} from '@modules/floors/types';

function createMockFloorMap(overrides: Partial<FloorMap> = {}): FloorMap {
    return {
        id: 'map-123',
        venueId: 'venue-123',
        organizationId: 'org-123',
        name: 'Test Floor',
        activeMap: false,
        canvasWidth: 1200,
        canvasHeight: 800,
        gridStep: 24,
        backgroundColor: '#333333',
        createdAt: '2026-06-18T10:00:00Z',
        updatedAt: '2026-06-18T10:00:00Z',
        ...overrides,
    };
}

const defaultProps: DeleteFloorMapDialogProps = {
    open: true,
    floorMap: createMockFloorMap(),
    isSubmitting: false,
    submitError: null,
    onClose: vi.fn(),
    onConfirm: vi.fn(),
};

function renderComponent(props: Partial<DeleteFloorMapDialogProps> = {}): ReturnType<typeof render> {
    return render(<DeleteFloorMapDialog {...defaultProps} {...props} />);
}

describe('DeleteFloorMapDialog', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    // ── Open / close ──
    test('renders dialog with floor map name', () => {
        renderComponent();

        expect(screen.getByText('Delete Floor Map?')).toBeInTheDocument();
        expect(screen.getByText(/Test Floor/)).toBeInTheDocument();
        expect(screen.getByText('Cancel')).toBeInTheDocument();
        expect(screen.getByText('Delete')).toBeInTheDocument();
    });

    test('does not render when open is false', () => {
        renderComponent({open: false});

        expect(screen.queryByText('Delete Floor Map?')).not.toBeInTheDocument();
    });

    test('calls onClose when Cancel is clicked', () => {
        const onClose = vi.fn();
        renderComponent({onClose});

        fireEvent.click(screen.getByText('Cancel'));
        expect(onClose).toHaveBeenCalled();
    });

    test('does not call onClose when isSubmitting is true', () => {
        const onClose = vi.fn();
        renderComponent({onClose, isSubmitting: true});

        // Buttons should be disabled when submitting
        expect(screen.getByText('Cancel')).toBeDisabled();
        expect(screen.getByText('Deleting...')).toBeDisabled();
    });

    // ── Confirm ──
    test('calls onConfirm with floor map id', () => {
        const onConfirm = vi.fn();
        renderComponent({onConfirm});

        fireEvent.click(screen.getByText('Delete'));
        expect(onConfirm).toHaveBeenCalledWith('map-123');
    });

    // ── Active map ──
    test('shows active map warning and hides Delete button for active map', () => {
        renderComponent({floorMap: createMockFloorMap({activeMap: true})});

        expect(
            screen.getByText('This floor map is currently active.'),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                'You must set a different floor map as active before deleting this one.',
            ),
        ).toBeInTheDocument();

        // Delete button should not be present
        expect(screen.queryByText('Delete')).not.toBeInTheDocument();

        // Should show "Close" instead of "Cancel"
        expect(screen.getByText('Close')).toBeInTheDocument();
        expect(screen.queryByText('Cancel')).not.toBeInTheDocument();
    });

    // ── Submitting state ──
    test('disables buttons when isSubmitting is true for regular map', () => {
        renderComponent({isSubmitting: true});

        expect(screen.getByText('Cancel')).toBeDisabled();
        expect(screen.getByText('Deleting...')).toBeDisabled();
    });

    // ── Error display ──
    test('shows submit error alert', () => {
        renderComponent({submitError: 'Failed to delete floor map'});

        expect(screen.getByText('Failed to delete floor map')).toBeInTheDocument();
    });

    test('does not show submit error when null', () => {
        renderComponent({submitError: null});

        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    // ── Null floor map ──
    test('handles null floor map gracefully', () => {
        renderComponent({floorMap: null});

        expect(screen.getByText('Delete Floor Map?')).toBeInTheDocument();

        // Should render with generic text
        expect(screen.getByText(/this floor map/)).toBeInTheDocument();
    });
});
