import React from 'react';
import {describe, expect, test, vi, afterEach} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui/ThemeProvider';
import type {FloorMap} from '@/types/firestore';
import DeleteFloorMapDialog from '@modules/venueSettings/components/DeleteFloorMapDialog';

const inactiveMap: FloorMap = {
    id: 'map-1',
    organizationId: '',
    venueId: 'dev-venue-001',
    name: 'Main Floor',
    activeMap: false,
    canvasWidth: 1200,
    canvasHeight: 800,
    gridStep: 24,
    backgroundColor: '#333333',
    createdAt: {seconds: 1000, nanoseconds: 0} as FloorMap['createdAt'],
    updatedAt: {seconds: 1000, nanoseconds: 0} as FloorMap['updatedAt'],
};

const activeMap: FloorMap = {
    ...inactiveMap,
    id: 'map-2',
    name: 'Active Floor',
    activeMap: true,
};

const defaultProps = {
    open: true,
    floorMap: inactiveMap,
    isSubmitting: false,
    submitError: null as string | null,
    onClose: vi.fn(),
    onConfirm: vi.fn(),
};

function renderDialog(props: Partial<typeof defaultProps> = {}) {
    return render(
        <ThemeProvider>
            <DeleteFloorMapDialog {...defaultProps} {...props} />
        </ThemeProvider>
    );
}

describe('DeleteFloorMapDialog', () => {
    afterEach(() => {
        vi.clearAllMocks();
    });

    test('shows warning for active map', () => {
        renderDialog({floorMap: activeMap});

        expect(screen.getByText('This floor map is currently active.')).toBeInTheDocument();
        expect(screen.getByText(/You must set a different floor map as active/)).toBeInTheDocument();
    });

    test('active map: no delete button, only close button', () => {
        renderDialog({floorMap: activeMap});

        expect(screen.getByText('Close')).toBeInTheDocument();
        expect(screen.queryByText('Delete')).not.toBeInTheDocument();
    });

    test('inactive map: shows delete confirmation and delete button', () => {
        renderDialog({floorMap: inactiveMap});

        expect(screen.getByText(/Are you sure you want to delete/)).toBeInTheDocument();
        expect(screen.getByText('Delete')).toBeInTheDocument();
    });

    test('inactive map: confirm calls onConfirm with map ID', () => {
        const onConfirm = vi.fn();

        renderDialog({floorMap: inactiveMap, onConfirm});

        fireEvent.click(screen.getByText('Delete'));
        expect(onConfirm).toHaveBeenCalledWith('map-1');
    });

    test('cancel calls onClose', () => {
        const onClose = vi.fn();

        renderDialog({onClose, floorMap: inactiveMap});

        fireEvent.click(screen.getByText('Cancel'));
        expect(onClose).toHaveBeenCalled();
    });

    test('close calls onClose for active map', () => {
        const onClose = vi.fn();

        renderDialog({onClose, floorMap: activeMap});

        fireEvent.click(screen.getByText('Close'));
        expect(onClose).toHaveBeenCalled();
    });

    test('shows submit error alert when set', () => {
        renderDialog({submitError: 'Failed to delete'});

        expect(screen.getByRole('alert')).toHaveTextContent('Failed to delete');
    });

    test('delete button disabled while isSubmitting', () => {
        renderDialog({isSubmitting: true, floorMap: inactiveMap});

        expect(screen.getByText('Deleting...')).toBeDisabled();
    });

    test('cancel button disabled while isSubmitting', () => {
        renderDialog({isSubmitting: true, floorMap: inactiveMap});

        const cancelButton = screen.getByText('Cancel');

        expect(cancelButton).toBeDisabled();
    });
});
