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
    test('allows deletion of floor map regardless of active state', () => {
        renderComponent({floorMap: createMockFloorMap({activeMap: true})});

        // No warning shown
        expect(
            screen.queryByText('This floor map is currently active.'),
        ).not.toBeInTheDocument();

        // Delete button always present
        expect(screen.getByText('Delete')).toBeInTheDocument();
        expect(screen.getByText('Cancel')).toBeInTheDocument();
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

    // ── Escape while submitting ──
    test('does not call onClose when escape is pressed while submitting', () => {
        const onClose = vi.fn();
        renderComponent({onClose, isSubmitting: true});

        fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});

        expect(onClose).not.toHaveBeenCalled();
    });

    // ── handleConfirm with null floorMap ──
    test('handleConfirm is safe when floorMap is null', () => {
        const onConfirm = vi.fn();
        renderComponent({floorMap: null, onConfirm});

        fireEvent.click(screen.getByText('Delete'));

        expect(onConfirm).not.toHaveBeenCalled();
    });

    // ── Null floor map + error display shows Unknown ──
    test('shows "Unknown" floor map name in error display when floorMap is null', () => {
        renderComponent({floorMap: null, submitError: 'Something failed'});

        expect(screen.getByText('Something failed')).toBeInTheDocument();
        expect(screen.getByText('Unknown')).toBeInTheDocument();
    });

    // ── LinearProgress ──
    test('renders LinearProgress when isSubmitting is true', () => {
        renderComponent({isSubmitting: true});

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    test('does not render LinearProgress when isSubmitting is false', () => {
        renderComponent({isSubmitting: false});

        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });
});
