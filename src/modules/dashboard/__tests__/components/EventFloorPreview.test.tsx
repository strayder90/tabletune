import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {render, screen, within} from '@testing-library/react';

import {DEFAULT_STATUS_COLORS} from '@modules/floorEditor/utils/tableUtils';
import EventFloorPreview from '@modules/dashboard/components/EventFloorPreview';
import type {Table} from '@/types/firestore';

const mockUseContainerSize = vi.hoisted(() => vi.fn());

vi.mock('@modules/floorEditor/hooks/useContainerSize', () => ({
    useContainerSize: (...args: unknown[]) => mockUseContainerSize(...args),
}));

const mockFloorMap = {
    id: 'map-1',
    venueId: 'venue-1',
    organizationId: 'org-1',
    name: 'Main Floor',
    activeMap: true,
    canvasWidth: 1000,
    canvasHeight: 800,
    gridStep: 48,
    backgroundColor: '#333333',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: null,
};

function makeTable(overrides: Partial<Table> & {id: string}): Table {
    return {
        venueId: 'venue-1',
        floorMapId: 'map-1',
        label: 'Table 1',
        capacity: 4,
        shape: 'round',
        positionX: 100,
        positionY: 100,
        width: 80,
        height: 80,
        rotation: 0,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        ...overrides,
    };
}

function getShapeForLabel(label: string): HTMLElement {
    const labelElement = screen.getByText(label);
    const shape = labelElement.parentElement;

    if (!shape) {
        throw new Error(`Table shape not found for label ${label}`);
    }

    return shape;
}

/**
 * happy-dom's getComputedStyle does not resolve clamp() or shorthand-border
 * color interactions reliably, so assert against the emotion-generated
 * stylesheet rule for the element's class instead.
 */
function getRuleStyle(element: HTMLElement, property: string): string | null {
    const className = element.className.split(' ').pop();

    for (const sheet of Array.from(document.styleSheets)) {
        let cssRules: CSSRule[] = [];

        try {
            cssRules = Array.from(sheet.cssRules);
        } catch {
            continue;
        }

        for (const rule of cssRules) {
            if (rule instanceof CSSStyleRule && rule.selectorText.includes(String(className))) {
                const value = rule.style.getPropertyValue(property);

                if (value) {
                    return value;
                }
            }
        }
    }

    return null;
}

describe('EventFloorPreview', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUseContainerSize.mockReturnValue({width: 500, height: 0, ref: vi.fn()});
    });

    test('renders title, canvas frame with aria role, and legend', () => {
        render(
            <EventFloorPreview
                floorMap={mockFloorMap}
                tables={[makeTable({id: 't-1'})]}
                statusMap={{}}
            />
        );

        expect(screen.getByText('Floor Preview')).toBeInTheDocument();
        const frame = screen.getByRole('img');
        expect(frame).toHaveAttribute('aria-label', 'Floor preview: Main Floor');
        expect(screen.getByText('Free')).toBeInTheDocument();
        expect(screen.getByText('Reserved')).toBeInTheDocument();
        expect(screen.getByText('Occupied')).toBeInTheDocument();
    });

    test('renders round tables with 50% border radius', () => {
        render(
            <EventFloorPreview
                floorMap={mockFloorMap}
                tables={[makeTable({id: 't-1'})]}
                statusMap={{}}
            />
        );

        const shape = getShapeForLabel('Table 1');
        expect(getRuleStyle(shape, 'border-radius')).toBe('50%');
        expect(shape).toHaveAttribute('aria-hidden', 'true');
    });

    test('renders vip_booth tables with scaled corner radius', () => {
        const vipTable = makeTable({id: 't-1', shape: 'vip_booth', width: 80, height: 60});
        render(
            <EventFloorPreview
                floorMap={mockFloorMap}
                tables={[vipTable]}
                statusMap={{}}
            />
        );

        // containerWidth 500 / canvasWidth 1000 → scale 0.5 → radius = 8 * 0.5 = 4
        const shape = getShapeForLabel('Table 1');
        expect(getRuleStyle(shape, 'border-radius')).toBe('4px');
    });

    test('scales position and dimensions by the container ratio', () => {
        const squareTable = makeTable({id: 't-1', shape: 'square', width: 80, height: 80});
        render(
            <EventFloorPreview
                floorMap={mockFloorMap}
                tables={[squareTable]}
                statusMap={{}}
            />
        );

        const shape = getShapeForLabel('Table 1');
        expect(getRuleStyle(shape, 'left')).toBe('50px');    // 100 * 0.5
        expect(getRuleStyle(shape, 'top')).toBe('50px');     // 100 * 0.5
        expect(getRuleStyle(shape, 'width')).toBe('40px');   // 80 * 0.5
        expect(getRuleStyle(shape, 'height')).toBe('40px');  // 80 * 0.5
    });

    test('uses status colors from DEFAULT_STATUS_COLORS', () => {
        render(
            <EventFloorPreview
                floorMap={mockFloorMap}
                tables={[makeTable({id: 't-1'})]}
                statusMap={{'t-1': 'reserved'}}
            />
        );

        const shape = getShapeForLabel('Table 1');
        expect(getRuleStyle(shape, 'border-color')).toBe(DEFAULT_STATUS_COLORS.reserved.stroke);
    });

    test('defaults tables with no status entry to free', () => {
        render(
            <EventFloorPreview
                floorMap={mockFloorMap}
                tables={[makeTable({id: 't-1'})]}
                statusMap={{}}
            />
        );

        const shape = getShapeForLabel('Table 1');
        expect(getRuleStyle(shape, 'border-color')).toBe(DEFAULT_STATUS_COLORS.free.stroke);
    });

    test('renders legend counts from countFloorStatuses', () => {
        const tables = [
            makeTable({id: 't-1'}),
            makeTable({id: 't-2'}),
            makeTable({id: 't-3'}),
        ];
        render(
            <EventFloorPreview
                floorMap={mockFloorMap}
                tables={tables}
                statusMap={{'t-1': 'reserved', 't-2': 'occupied'}}
            />
        );

        // free=1, reserved=1, occupied=1 → three "1" count badges
        expect(screen.getAllByText('1')).toHaveLength(3);
        expect(screen.getByText('Free')).toBeInTheDocument();
        expect(screen.getByText('Reserved')).toBeInTheDocument();
        expect(screen.getByText('Occupied')).toBeInTheDocument();
    });

    test('applies a scale-based font size to the table label', () => {
        render(
            <EventFloorPreview
                floorMap={mockFloorMap}
                tables={[makeTable({id: 't-1'})]}
                statusMap={{}}
            />
        );

        // scale 0.5 → Math.max(8, 12 * 0.5) = 8px
        const label = screen.getByText('Table 1');
        expect(getRuleStyle(label, 'font-size')).toBe('8px');
    });

    test('skips tables with null positions', () => {
        const tables = [
            makeTable({id: 't-1', label: 'Positioned', positionX: 10, positionY: 10}),
            makeTable({id: 't-2', label: 'No Position', positionX: null, positionY: null}),
        ];
        render(
            <EventFloorPreview
                floorMap={mockFloorMap}
                tables={tables}
                statusMap={{}}
            />
        );

        expect(screen.getByText('Positioned')).toBeInTheDocument();
        expect(screen.queryByText('No Position')).not.toBeInTheDocument();
    });

    test('renders no table shapes when the container is not measured yet (scale 0)', () => {
        mockUseContainerSize.mockReturnValue({width: 0, height: 0, ref: vi.fn()});
        render(
            <EventFloorPreview
                floorMap={mockFloorMap}
                tables={[makeTable({id: 't-1'})]}
                statusMap={{}}
            />
        );

        expect(screen.queryByText('Table 1')).not.toBeInTheDocument();
        expect(screen.getByRole('img')).toBeInTheDocument();
    });

    test('renders the empty notice when there are no tables', () => {
        render(
            <EventFloorPreview
                floorMap={mockFloorMap}
                tables={[]}
                statusMap={{}}
            />
        );

        const frame = screen.getByRole('img');
        expect(within(frame).getByText('No tables on this floor map')).toBeInTheDocument();
        // Legend still renders with zero counts
        expect(screen.getByText('Free')).toBeInTheDocument();
    });

    test('renders the floor map not available notice when floorMap is null', () => {
        render(
            <EventFloorPreview
                floorMap={null}
                tables={[]}
                statusMap={{}}
            />
        );

        expect(screen.getByText('Floor map not available')).toBeInTheDocument();
        expect(screen.queryByRole('img')).not.toBeInTheDocument();
    });

    test('renders the floor map not available notice for invalid dimensions', () => {
        render(
            <EventFloorPreview
                floorMap={{...mockFloorMap, canvasWidth: 0, canvasHeight: 0}}
                tables={[makeTable({id: 't-1'})]}
                statusMap={{}}
            />
        );

        expect(screen.getByText('Floor map not available')).toBeInTheDocument();
        expect(screen.queryByRole('img')).not.toBeInTheDocument();
    });
});
