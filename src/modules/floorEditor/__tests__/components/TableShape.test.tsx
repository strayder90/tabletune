import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render} from '@testing-library/react';

/**
 * Map Konva props to data-* attributes for reliable DOM testing.
 * React doesn't render Konva-specific props like fontStyle, strokeWidth,
 * or listening as HTML attributes on custom elements.
 */
function toDataAttrs(props: Record<string, unknown>): Record<string, string> {
    const attrs: Record<string, string> = {};

    for (const [key, value] of Object.entries(props)) {
        if (key === 'children' || key === 'ref' || key === 'key') {
            continue;
        }

        const dataKey = `data-${key.replace(/([A-Z])/g, '-$1').toLowerCase()}`;

        attrs[dataKey] = String(value);
    }

    return attrs;
}

/**
 * Test controller to invoke callbacks from Konva mock.
 * This is populated by the mock Group component when it renders.
 */
const mockGroupController = {
    // eslint-disable-next-line no-unused-vars
    onDragEnd: null as ((x: number, y: number) => void) | null,
    onTableClick: null as (() => void) | null,
    onTap: null as (() => void) | null,
};

vi.mock('react-konva', () => ({
    Group: ({children, onDragEnd, onClick, onTap, ...props}: Record<string, unknown>) => {
        // Wire up onDragEnd so tests can trigger it
        if (onDragEnd) {
            mockGroupController.onDragEnd = (x: number, y: number) => {
                // eslint-disable-next-line no-unused-vars
                (onDragEnd as (e: Record<string, unknown>) => void)({
                    target: {
                        x: () => x,
                        y: () => y,
                        position: () => {},
                    },
                });
            };
        } else {
            mockGroupController.onDragEnd = null;
        }

        // Wire up onTableClick — the Group receives onClick prop (wrapping onTableClick)
        if (onClick) {
            mockGroupController.onTableClick = () => {
                (onClick as () => void)();
            };
        } else {
            mockGroupController.onTableClick = null;
        }

        // Wire up onTap (passed directly to Group from TableShape)
        if (onTap) {
            mockGroupController.onTap = () => {
                (onTap as () => void)();
            };
        } else {
            mockGroupController.onTap = null;
        }

        return React.createElement('group', {'data-testid': 'konva-group', ...toDataAttrs(props), children});
    },
    Circle: (props: Record<string, unknown>) => React.createElement('circle', {'data-testid': 'konva-circle', ...toDataAttrs(props)}),
    Rect: (props: Record<string, unknown>) => React.createElement('rect', {'data-testid': 'konva-rect', ...toDataAttrs(props)}),
    Text: (props: Record<string, unknown>) => React.createElement('text', {'data-testid': 'konva-text', ...toDataAttrs(props)}),
}));

import TableShape from '@modules/floorEditor/components/TableShape';
import type {TableShapeProps} from '@modules/floorEditor/types';

function createTableProps(overrides: Partial<TableShapeProps['table']> = {}): TableShapeProps {
    return {
        table: {
            id: 'table-1',
            label: 'T1',
            shape: 'round',
            status: 'free',
            positionX: 100,
            positionY: 200,
            rotation: 0,
            width: null,
            height: null,
            capacity: 4,
            ...overrides,
        },
        gridStep: 24,
    };
}

describe('TableShape', () => {
    test('renders a Group element', () => {
        render(<TableShape {...createTableProps()} />);

        const group = document.querySelector('group');

        expect(group).toBeInTheDocument();
    });

    test('Group has correct x and y attributes from position', () => {
        render(<TableShape {...createTableProps({positionX: 150, positionY: 250})} />);

        const group = document.querySelector('group');

        expect(group).toHaveAttribute('data-x', '150');
        expect(group).toHaveAttribute('data-y', '250');
    });

    test('Group has rotation attribute', () => {
        render(<TableShape {...createTableProps({rotation: 45})} />);

        const group = document.querySelector('group');

        expect(group).toHaveAttribute('data-rotation', '45');
    });

    test('Group defaults rotation to 0 when not provided', () => {
        render(<TableShape {...createTableProps({rotation: null})} />);

        const group = document.querySelector('group');

        expect(group).toHaveAttribute('data-rotation', '0');
    });

    test('Group defaults x to 0 when positionX is null', () => {
        render(<TableShape {...createTableProps({positionX: null})} />);

        const group = document.querySelector('group');

        expect(group).toHaveAttribute('data-x', '0');
    });

    test('Group defaults y to 0 when positionY is null', () => {
        render(<TableShape {...createTableProps({positionY: null})} />);

        const group = document.querySelector('group');

        expect(group).toHaveAttribute('data-y', '0');
    });

    test('Group handles all position values being null', () => {
        render(<TableShape {...createTableProps({positionX: null, positionY: null, rotation: null})} />);

        const group = document.querySelector('group');

        expect(group).toHaveAttribute('data-x', '0');
        expect(group).toHaveAttribute('data-y', '0');
        expect(group).toHaveAttribute('data-rotation', '0');
    });

    test('Group has listening=true attribute', () => {
        render(<TableShape {...createTableProps()} />);

        const group = document.querySelector('group');

        expect(group).toHaveAttribute('data-listening', 'true');
    });

    test('Group has draggable=true attribute', () => {
        render(<TableShape {...createTableProps()} />);

        const group = document.querySelector('group');

        expect(group).toHaveAttribute('data-draggable', 'true');
    });

    test('accepts optional onTableClick callback without error', () => {
        const onTableClick = vi.fn();

        expect(() =>
            render(<TableShape {...createTableProps()} onTableClick={onTableClick} />)
        ).not.toThrow();

        expect(onTableClick).toBeDefined();
    });

    test('accepts optional onDragEnd callback without error', () => {
        const onDragEnd = vi.fn();

        expect(() =>
            render(<TableShape {...createTableProps()} onDragEnd={onDragEnd} />)
        ).not.toThrow();

        expect(onDragEnd).toBeDefined();
    });

    test('passes gridStep prop to component', () => {
        render(<TableShape {...createTableProps()} />);

        // gridStep is used internally by the drag handler — it's not a DOM attribute
        // We verify the component accepts it without error
        const group = document.querySelector('group');

        expect(group).toBeInTheDocument();
    });

    describe('round tables', () => {
        test('renders a Circle element for round shape', () => {
            render(<TableShape {...createTableProps({shape: 'round'})} />);

            const circle = document.querySelector('circle');

            expect(circle).toBeInTheDocument();
            expect(document.querySelector('rect')).not.toBeInTheDocument();
        });

        test('Circle radius = 24 + capacity * 2', () => {
            render(<TableShape {...createTableProps({shape: 'round', capacity: 6})} />);

            const circle = document.querySelector('circle');

            expect(circle).toHaveAttribute('data-radius', '36'); // 24 + 6 * 2
        });

        test('Circle radius defaults for capacity=4', () => {
            render(<TableShape {...createTableProps({shape: 'round', capacity: 4})} />);

            const circle = document.querySelector('circle');

            expect(circle).toHaveAttribute('data-radius', '32'); // 24 + 4 * 2
        });

        test('Circle has free status colors (green)', () => {
            render(<TableShape {...createTableProps({shape: 'round', status: 'free'})} />);

            const circle = document.querySelector('circle');

            expect(circle).toHaveAttribute('data-fill', 'rgba(34,197,94,.12)');
            expect(circle).toHaveAttribute('data-stroke', '#22c55e');
        });

        test('Circle has occupied status colors (red)', () => {
            render(<TableShape {...createTableProps({shape: 'round', status: 'occupied'})} />);

            const circle = document.querySelector('circle');

            expect(circle).toHaveAttribute('data-fill', 'rgba(239,68,68,.12)');
            expect(circle).toHaveAttribute('data-stroke', '#ef4444');
        });
    });

    describe('square tables', () => {
        test('renders a Rect element for square shape', () => {
            render(<TableShape {...createTableProps({shape: 'square'})} />);

            const rect = document.querySelector('rect');

            expect(rect).toBeInTheDocument();
            expect(document.querySelector('circle')).not.toBeInTheDocument();
        });

        test('Rect has default 60x60 dimensions', () => {
            render(<TableShape {...createTableProps({shape: 'square'})} />);

            const rect = document.querySelector('rect');

            expect(rect).toHaveAttribute('data-width', '60');
            expect(rect).toHaveAttribute('data-height', '60');
        });

        test('Rect uses stored width when provided', () => {
            render(<TableShape {...createTableProps({shape: 'square', width: 80, height: 80})} />);

            const rect = document.querySelector('rect');

            expect(rect).toHaveAttribute('data-width', '80');
            expect(rect).toHaveAttribute('data-height', '80');
        });

        test('Rect cornerRadius is 0 for square', () => {
            render(<TableShape {...createTableProps({shape: 'square'})} />);

            const rect = document.querySelector('rect');

            expect(rect).toHaveAttribute('data-corner-radius', '0');
        });

        test('Rect has reserved status colors (yellow)', () => {
            render(<TableShape {...createTableProps({shape: 'square', status: 'reserved'})} />);

            const rect = document.querySelector('rect');

            expect(rect).toHaveAttribute('data-fill', 'rgba(250,204,21,.12)');
            expect(rect).toHaveAttribute('data-stroke', '#eab308');
        });
    });

    describe('rectangle tables', () => {
        test('renders a Rect with default 80x50', () => {
            render(<TableShape {...createTableProps({shape: 'rectangle'})} />);

            const rect = document.querySelector('rect');

            expect(rect).toHaveAttribute('data-width', '80');
            expect(rect).toHaveAttribute('data-height', '50');
            expect(rect).toHaveAttribute('data-corner-radius', '0');
        });

        test('Rect has confirmed status colors (blue)', () => {
            render(<TableShape {...createTableProps({shape: 'rectangle', status: 'confirmed'})} />);

            const rect = document.querySelector('rect');

            expect(rect).toHaveAttribute('data-fill', 'rgba(59,130,246,.12)');
            expect(rect).toHaveAttribute('data-stroke', '#3b82f6');
        });
    });

    describe('vip_booth tables', () => {
        test('renders a Rect with default 80x60', () => {
            render(<TableShape {...createTableProps({shape: 'vip_booth'})} />);

            const rect = document.querySelector('rect');

            expect(rect).toHaveAttribute('data-width', '80');
            expect(rect).toHaveAttribute('data-height', '60');
        });

        test('Rect cornerRadius is 8 for vip_booth', () => {
            render(<TableShape {...createTableProps({shape: 'vip_booth'})} />);

            const rect = document.querySelector('rect');

            expect(rect).toHaveAttribute('data-corner-radius', '8');
        });
    });

    describe('text rendering', () => {
        test('renders Text elements for label and capacity', () => {
            render(<TableShape {...createTableProps({label: 'T1', capacity: 4})} />);

            const texts = document.querySelectorAll('text');

            expect(texts.length).toBeGreaterThanOrEqual(2);
        });

        test('first Text shows the table label', () => {
            render(<TableShape {...createTableProps({label: 'VIP-1'})} />);

            const texts = document.querySelectorAll('text');

            expect(texts[0]).toHaveAttribute('data-text', 'VIP-1');
        });

        test('second Text shows capacity in parentheses', () => {
            render(<TableShape {...createTableProps({capacity: 6})} />);

            const texts = document.querySelectorAll('text');

            expect(texts[1]).toHaveAttribute('data-text', '(6)');
        });

        test('Text elements use status color as fill', () => {
            render(<TableShape {...createTableProps({status: 'confirmed'})} />);

            const texts = document.querySelectorAll('text');

            texts.forEach((text) => {
                expect(text).toHaveAttribute('data-fill', '#3b82f6');
            });
        });

        test('label Text is bold (fontStyle=bold)', () => {
            render(<TableShape {...createTableProps({label: 'T1'})} />);

            const texts = document.querySelectorAll('text');

            expect(texts[0]).toHaveAttribute('data-font-style', 'bold');
        });

        test('label Text has font size 12', () => {
            render(<TableShape {...createTableProps({label: 'T1'})} />);

            const texts = document.querySelectorAll('text');

            expect(texts[0]).toHaveAttribute('data-font-size', '12');
        });
    });

    describe('stroke width', () => {
        test('Circle has strokeWidth=2', () => {
            render(<TableShape {...createTableProps({shape: 'round'})} />);

            const circle = document.querySelector('circle');

            expect(circle).toHaveAttribute('data-stroke-width', '2');
        });

        test('Rect has strokeWidth=2', () => {
            render(<TableShape {...createTableProps({shape: 'square'})} />);

            const rect = document.querySelector('rect');

            expect(rect).toHaveAttribute('data-stroke-width', '2');
        });
    });

    describe('selection ring', () => {
        test('renders gold ring circle when isSelected is true for round tables', () => {
            render(<TableShape {...createTableProps({shape: 'round', capacity: 4})} isSelected={true} />);

            const circles = document.querySelectorAll('circle');

            expect(circles).toHaveLength(2);

            // Ring should be the second circle with gold styling
            const ring = circles[1];

            expect(ring).toHaveAttribute('data-stroke', '#d4a853');
            expect(ring).toHaveAttribute('data-stroke-width', '3');
            // radius = 32 (cap=4) + 6 = 38
            expect(ring).toHaveAttribute('data-radius', '38');
        });

        test('renders gold ring rect when isSelected is true for square tables', () => {
            render(<TableShape {...createTableProps({shape: 'square', width: 60, height: 60, capacity: 4})} isSelected={true} />);

            const rects = document.querySelectorAll('rect');

            expect(rects).toHaveLength(2);

            // Ring should be the second rect with gold styling and slightly larger
            const ring = rects[1];

            expect(ring).toHaveAttribute('data-stroke', '#d4a853');
            expect(ring).toHaveAttribute('data-stroke-width', '3');
            expect(ring).toHaveAttribute('data-x', '-3');
            expect(ring).toHaveAttribute('data-y', '-3');
            expect(ring).toHaveAttribute('data-width', '66');
            expect(ring).toHaveAttribute('data-height', '66');
        });

        test('renders gold ring rect for rectangle tables', () => {
            render(<TableShape {...createTableProps({shape: 'rectangle', width: 80, height: 50, capacity: 6})} isSelected={true} />);

            const rects = document.querySelectorAll('rect');

            expect(rects).toHaveLength(2);
            expect(rects[1]).toHaveAttribute('data-width', '86');
            expect(rects[1]).toHaveAttribute('data-height', '56');
        });

        test('renders gold ring rect for VIP booth tables', () => {
            render(<TableShape {...createTableProps({shape: 'vip_booth', width: 80, height: 60, capacity: 4})} isSelected={true} />);

            const rects = document.querySelectorAll('rect');

            expect(rects).toHaveLength(2);
            expect(rects[1]).toHaveAttribute('data-corner-radius', '8');
        });

        test('does not render extra circle when isSelected is false for round tables', () => {
            render(<TableShape {...createTableProps({shape: 'round'})} isSelected={false} />);

            const circles = document.querySelectorAll('circle');

            expect(circles).toHaveLength(1);
        });

        test('does not render extra rect when isSelected is false for square tables', () => {
            render(<TableShape {...createTableProps({shape: 'square'})} isSelected={false} />);

            const rects = document.querySelectorAll('rect');

            expect(rects).toHaveLength(1);
        });

        test('does not render extra shapes when isSelected is undefined', () => {
            render(<TableShape {...createTableProps({shape: 'round'})} />);

            const circles = document.querySelectorAll('circle');

            expect(circles).toHaveLength(1);
        });
    });

    describe('drag and click handlers', () => {
        test('onDragEnd is called via mock controller when handler provided', () => {
            const onDragEnd = vi.fn();

            render(<TableShape {...createTableProps({id: 'table-drag-1'})} onDragEnd={onDragEnd} gridStep={24} />);

            // Trigger the drag end via the mock controller
            expect(mockGroupController.onDragEnd).not.toBeNull();
            mockGroupController.onDragEnd!(100, 200);

            expect(onDragEnd).toHaveBeenCalledTimes(1);
            expect(onDragEnd).toHaveBeenCalledWith('table-drag-1', expect.any(Number), expect.any(Number));
        });

        test('onDragEnd snaps position to nearest grid step', () => {
            const onDragEnd = vi.fn();

            render(<TableShape {...createTableProps({id: 'table-snap-1'})} onDragEnd={onDragEnd} gridStep={24} />);

            // Drag to position 37, 55 — should snap to 48, 48 (nearest 24)
            mockGroupController.onDragEnd!(37, 55);

            expect(onDragEnd).toHaveBeenCalledWith('table-snap-1', 48, 48);
        });

        test('onDragEnd snaps to exact grid positions', () => {
            const onDragEnd = vi.fn();

            render(<TableShape {...createTableProps({id: 'table-snap-2'})} onDragEnd={onDragEnd} gridStep={24} />);

            // Drag to position 24, 48 — should stay at 24, 48 (already on grid)
            mockGroupController.onDragEnd!(24, 48);

            expect(onDragEnd).toHaveBeenCalledWith('table-snap-2', 24, 48);
        });

        test('onTableClick fires when handler provided', () => {
            const onTableClick = vi.fn();

            render(<TableShape {...createTableProps({id: 'table-click-1'})} onTableClick={onTableClick} />);

            expect(mockGroupController.onTableClick).not.toBeNull();
            mockGroupController.onTableClick!();

            expect(onTableClick).toHaveBeenCalledTimes(1);
            expect(onTableClick).toHaveBeenCalledWith('table-click-1');
        });

        test('onTap fires when handler provided', () => {
            const onTableClick = vi.fn();

            render(<TableShape {...createTableProps({id: 'table-tap-1'})} onTableClick={onTableClick} />);

            expect(mockGroupController.onTap).not.toBeNull();
            mockGroupController.onTap!();

            expect(onTableClick).toHaveBeenCalledTimes(1);
            expect(onTableClick).toHaveBeenCalledWith('table-tap-1');
        });

        test('onDragEnd handler is always set when gridStep is provided', () => {
            render(<TableShape {...createTableProps({id: 'table-always-drag'})} gridStep={24} />);

            // The component always passes onDragEnd (it's always wired from handleDragEnd)
            expect(mockGroupController.onDragEnd).not.toBeNull();
        });

        test('onTableClick is not set when no onTableClick prop provided', () => {
            render(<TableShape {...createTableProps({id: 'table-no-click'})} />);

            expect(mockGroupController.onTableClick).toBeNull();
        });

        test('onTap is not set when no onTableClick prop provided', () => {
            render(<TableShape {...createTableProps({id: 'table-no-tap'})} />);

            expect(mockGroupController.onTap).toBeNull();
        });
    });
});
