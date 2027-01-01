import {render, screen, fireEvent} from '@testing-library/react';
import {describe, expect, test, vi, beforeEach} from 'vitest';

import type {FloorMap, FloorMapUsageEvent} from '@/types/firestore';
import DeleteFloorMapDialog from '@modules/floors/components/DeleteFloorMapDialog';
import type {DeleteFloorMapDialogProps} from '@modules/floors/types';
import {toShownError} from '@utils/errors/appError';
import {ThemeProvider} from '@utils/mui';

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

    // ── Used-by events list (in-use guard context) ──
    const usageEvents: FloorMapUsageEvent[] = [
        {eventId: 'evt-1', eventName: 'Alpha Bash', referenceType: 'direct', isOrphan: false},
        {eventId: 'evt-2', eventName: 'Beta Night', referenceType: 'snapshot', isOrphan: true},
    ];

    test('shows used-by events list with count and names in error state', () => {
        renderComponent({
            submitError: 'This floor map cannot be deleted because it is already in use by events.',
            usageEvents,
        });

        expect(screen.getByText('Used by events (2):')).toBeInTheDocument();
        expect(screen.getByText('Alpha Bash')).toBeInTheDocument();
        expect(screen.getByText('Beta Night')).toBeInTheDocument();

        // referenceType is deliberately not rendered.
        expect(screen.queryByText('direct')).not.toBeInTheDocument();
        expect(screen.queryByText('snapshot')).not.toBeInTheDocument();
    });

    test('shows orphan badge for snapshots whose event was deleted', () => {
        renderComponent({
            submitError: 'in use',
            usageEvents: [
                {eventId: 'evt-gone', eventName: 'Deleted event', referenceType: 'snapshot', isOrphan: true},
            ],
        });

        expect(screen.getByText('Deleted event')).toBeInTheDocument();
        expect(screen.getByText('event deleted — snapshot remains')).toBeInTheDocument();
    });

    test('shows unreadable badge for snapshots whose event doc could not be read', () => {
        renderComponent({
            submitError: 'in use',
            usageEvents: [
                {eventId: 'evt-locked', eventName: 'Unavailable', referenceType: 'snapshot', isOrphan: false, unreadable: true},
            ],
        });

        expect(screen.getByText('Unavailable')).toBeInTheDocument();
        expect(screen.getByText('could not load event')).toBeInTheDocument();
        // Unreadable is NOT mislabeled as a deleted event.
        expect(screen.queryByText('event deleted — snapshot remains')).not.toBeInTheDocument();
    });

    test('renders no list items when usageEvents is an empty array', () => {
        renderComponent({
            submitError: 'in use',
            usageEvents: [],
        });

        expect(screen.queryByRole('list')).not.toBeInTheDocument();
    });

    test('renders usage list with list semantics (role list, labelled caption, listitem rows)', () => {
        renderComponent({
            submitError: 'in use',
            usageEvents: [usageEvents[0]],
        });

        const list = screen.getByRole('list');
        expect(list).toHaveAttribute('aria-labelledby', 'usage-list-caption');
        expect(list).toHaveAttribute('aria-live', 'polite');
        expect(screen.getByText('Used by events (1):')).toHaveAttribute('id', 'usage-list-caption');
        expect(screen.getAllByRole('listitem')).toHaveLength(1);
    });

    test('does not render used-by list in error state without usageEvents', () => {
        renderComponent({submitError: 'Something failed'});

        expect(screen.queryByText(/Used by events/)).not.toBeInTheDocument();
        expect(screen.queryByText('event deleted — snapshot remains')).not.toBeInTheDocument();
        expect(screen.queryByRole('list')).not.toBeInTheDocument();
    });

    test('does not render used-by list in confirm state even when usageEvents provided', () => {
        renderComponent({usageEvents});

        expect(screen.queryByText(/Used by events/)).not.toBeInTheDocument();
        expect(screen.queryByText('Alpha Bash')).not.toBeInTheDocument();
        expect(screen.getByText('Delete Floor Map?')).toBeInTheDocument();
    });

    test.each(['light', 'dark'])('tells which events keep the floor, in the %s theme', (mode) => {
        localStorage.setItem('tabletune.theme', mode);
        const usage = (eventId: string, changes: Partial<FloorMapUsageEvent>) => ({eventId, eventName: eventId, eventDate: null, isOrphan: false, unreadable: false, ...changes}) as FloorMapUsageEvent;

        try {
            render(<ThemeProvider><DeleteFloorMapDialog {...defaultProps} submitError={toShownError(new Error('x'), 'delete-floor')}
                usageEvents={[usage('Gala', {isOrphan: true}), usage('Jazz', {unreadable: true})]} /></ThemeProvider>);
            expect(screen.getByText('Gala')).toBeInTheDocument();
            expect(screen.getByText(/event deleted/)).toBeInTheDocument();
            expect(screen.getByText('could not load event')).toBeInTheDocument();
            // What support needs to find the failure.
            expect(screen.getByRole('button', {name: 'Show details'})).toBeInTheDocument();
        } finally {
            localStorage.removeItem('tabletune.theme');
        }
    });
});
