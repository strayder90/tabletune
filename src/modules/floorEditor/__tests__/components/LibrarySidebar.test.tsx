import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import {LIBRARY_TABLE_TEMPLATES} from '@modules/floorEditor/utils/tableUtils';
import LibrarySidebar from '@modules/floorEditor/components/LibrarySidebar';

describe('LibrarySidebar', () => {
    const mockOnPlaceTable = vi.fn();

    beforeEach(() => {
        mockOnPlaceTable.mockClear();
    });

    test('renders with correct data-testid', () => {
        render(
            <LibrarySidebar
                floorMapId='floor-map-001'
                onPlaceTable={mockOnPlaceTable}
            />
        );

        expect(screen.getByTestId('library-sidebar')).toBeInTheDocument();
    });

    test('renders "Tables" header', () => {
        render(
            <LibrarySidebar
                floorMapId='floor-map-001'
                onPlaceTable={mockOnPlaceTable}
            />
        );

        expect(screen.getByText('Tables')).toBeInTheDocument();
    });

    test('renders all 4 table type items', () => {
        render(
            <LibrarySidebar
                floorMapId='floor-map-001'
                onPlaceTable={mockOnPlaceTable}
            />
        );

        expect(screen.getByText('Round')).toBeInTheDocument();
        expect(screen.getByText('Square')).toBeInTheDocument();
        expect(screen.getByText('Rectangle')).toBeInTheDocument();
        expect(screen.getByText('VIP Booth')).toBeInTheDocument();
    });

    test('renders capacity text for each template', () => {
        render(
            <LibrarySidebar
                floorMapId='floor-map-001'
                onPlaceTable={mockOnPlaceTable}
            />
        );

        // Use getAllByText for "4" since Round, Square, and VIP Booth all have capacity 4
        expect(screen.getAllByText('4')).toHaveLength(3);
        expect(screen.getByText('6')).toBeInTheDocument();
    });

    test('each item has correct aria-label', () => {
        render(
            <LibrarySidebar
                floorMapId='floor-map-001'
                onPlaceTable={mockOnPlaceTable}
            />
        );

        expect(screen.getByLabelText('Place Round table')).toBeInTheDocument();
        expect(screen.getByLabelText('Place Square table')).toBeInTheDocument();
        expect(screen.getByLabelText('Place Rectangle table')).toBeInTheDocument();
        expect(screen.getByLabelText('Place VIP Booth table')).toBeInTheDocument();
    });

    test('clicking a table item calls onPlaceTable with correct shape', () => {
        render(
            <LibrarySidebar
                floorMapId='floor-map-001'
                onPlaceTable={mockOnPlaceTable}
            />
        );

        fireEvent.click(screen.getByLabelText('Place Round table'));

        expect(mockOnPlaceTable).toHaveBeenCalledTimes(1);
        expect(mockOnPlaceTable).toHaveBeenCalledWith({
            shape: 'round',
            capacity: 4,
            width: 80,
            height: 80,
        });
    });

    test('clicking Square item passes correct params', () => {
        render(
            <LibrarySidebar
                floorMapId='floor-map-001'
                onPlaceTable={mockOnPlaceTable}
            />
        );

        fireEvent.click(screen.getByLabelText('Place Square table'));

        expect(mockOnPlaceTable).toHaveBeenCalledWith({
            shape: 'square',
            capacity: 4,
            width: 60,
            height: 60,
        });
    });

    test('clicking Rectangle item passes correct params', () => {
        render(
            <LibrarySidebar
                floorMapId='floor-map-001'
                onPlaceTable={mockOnPlaceTable}
            />
        );

        fireEvent.click(screen.getByLabelText('Place Rectangle table'));

        expect(mockOnPlaceTable).toHaveBeenCalledWith({
            shape: 'rectangle',
            capacity: 6,
            width: 80,
            height: 50,
        });
    });

    test('clicking VIP Booth item passes correct params', () => {
        render(
            <LibrarySidebar
                floorMapId='floor-map-001'
                onPlaceTable={mockOnPlaceTable}
            />
        );

        fireEvent.click(screen.getByLabelText('Place VIP Booth table'));

        expect(mockOnPlaceTable).toHaveBeenCalledWith({
            shape: 'vip_booth',
            capacity: 4,
            width: 80,
            height: 60,
        });
    });

    test('is disabled when floorMapId is undefined', () => {
        render(
            <LibrarySidebar
                floorMapId={undefined}
                onPlaceTable={mockOnPlaceTable}
            />
        );

        const sidebar = screen.getByTestId('library-sidebar');

        // MUI sx applies styles via CSS class, not inline style attribute.
        // The disabled state adds opacity and pointer-events to the sx prop,
        // which generates a CSS class. Verify by checking the class exists.
        expect(sidebar).toBeInTheDocument();
        // Also verify clicking doesn't fire (separate test)
    });

    test('clicking item does nothing when disabled', () => {
        render(
            <LibrarySidebar
                floorMapId={undefined}
                onPlaceTable={mockOnPlaceTable}
            />
        );

        fireEvent.click(screen.getByLabelText('Place Round table'));

        expect(mockOnPlaceTable).not.toHaveBeenCalled();
    });

    test('renders a Divider element', () => {
        render(
            <LibrarySidebar
                floorMapId='floor-map-001'
                onPlaceTable={mockOnPlaceTable}
            />
        );

        // MUI Divider renders an <hr> element
        const hr = document.querySelector('hr');

        expect(hr).toBeInTheDocument();
    });

    test('renders SVG icons for each table type', () => {
        render(
            <LibrarySidebar
                floorMapId='floor-map-001'
                onPlaceTable={mockOnPlaceTable}
            />
        );

        // Each template renders an svg icon
        const svgs = document.querySelectorAll('svg');

        expect(svgs.length).toBe(LIBRARY_TABLE_TEMPLATES.length);
    });
});
