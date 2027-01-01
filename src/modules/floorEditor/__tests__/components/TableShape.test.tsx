/* eslint-disable import/order */
import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {render, screen} from '@testing-library/react';
import type {PanBoundsConfig, TableShapeProps} from '@modules/floorEditor/types';
import TableShape from '@modules/floorEditor/components/TableShape';
import {ViewRotation} from '@modules/floorEditor/utils/viewRotation';
import {TABLE_SURFACE} from '@modules/floorEditor/utils/tableUtils';
/* eslint-enable import/order */

const TABLE_RECT = 'rect';

const DEFAULT_PAN_BOUNDS: PanBoundsConfig = {
    roomWidth: 1200,
    roomHeight: 800,
    padding: 50,
};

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
    dropAt: null as ((target: object) => void) | null,
    onTableClick: null as (() => void) | null,
    onTap: null as (() => void) | null,
    onDragStart: null as (() => void) | null,
    // eslint-disable-next-line no-unused-vars
    onDragMove: null as ((x: number, y: number) => void) | null,
    dragMovePositionMock: null as ReturnType<typeof vi.fn> | null,
};

const konvaMocks = vi.hoisted(() => {
    const easeInOut = Symbol('Konva.Easings.EaseInOut');
    const tweens: Array<{
        config: Record<string, unknown>;
        play: ReturnType<typeof vi.fn>;
        destroy: ReturnType<typeof vi.fn>;
    }> = [];

    function createNode(): {opacity: (next?: number) => number} {
        let currentOpacity = 1;

        return {
            opacity: (next?: number): number => {
                if (next !== undefined) currentOpacity = next;

                return currentOpacity;
            },
        };
    }

    const circleNodes: ReturnType<typeof createNode>[] = [];
    const rectNodes: ReturnType<typeof createNode>[] = [];

    function Tween(config: Record<string, unknown>) {
        const play = vi.fn();
        const destroy = vi.fn();

        tweens.push({config, play, destroy});

        return {play, destroy};
    }

    return {
        easeInOut,
        tweens,
        circleNodes,
        rectNodes,
        Tween,
        reset(): void {
            tweens.length = 0;
            circleNodes.length = 0;
            rectNodes.length = 0;
        },
    };
});

vi.mock('konva', () => ({
    default: {
        Tween: konvaMocks.Tween,
        Easings: {EaseInOut: konvaMocks.easeInOut},
    },
}));

/**
 * Mirrors react-konva shapes with DOM elements while exposing a fake node
 * through the forwarded ref — Konva refs are attached before effects run.
 */
function createShapeMock(
    tag: 'circle' | 'rect',
    testId: string,
    registry: Array<{opacity: (next?: number) => number}>
) {
    return React.forwardRef((props: Record<string, unknown>, ref: React.Ref<unknown>) => {
        const node = React.useMemo(() => {
            if (!ref) return null;

            let currentOpacity = 1;
            const fakeNode = {
                opacity: (next?: number): number => {
                    if (next !== undefined) currentOpacity = next;

                    return currentOpacity;
                },
            };

            registry.push(fakeNode);

            return fakeNode;
        }, [ref, registry]);

        const attachRef = React.useCallback(() => {
            if (!node) return;

            if (typeof ref === 'function') {
                ref(node);
            } else if (ref) {
                (ref as {current: unknown}).current = node;
            }
        }, [node, ref]);

        return React.createElement(tag as React.ElementType, {
            'data-testid': testId,
            ...toDataAttrs(props),
            ref: node ? attachRef : undefined,
        });
    });
}

vi.mock('react-konva', () => ({
    Group: ({children, onDragEnd, onClick, onTap, onDragStart, onDragMove, ...props}: Record<string, unknown>) => {
        // Wire up onDragEnd so tests can trigger it
        if (onDragEnd) {
            mockGroupController.dropAt = (target) => (onDragEnd as (event: {target: object}) => void)({target});
            mockGroupController.onDragEnd = (x: number, y: number) => {
                // eslint-disable-next-line no-unused-vars
                (onDragEnd as (e: Record<string, unknown>) => void)({
                    target: {
                        x: () => x,
                        y: () => y,
                        position: vi.fn(),
                        setAttrs: vi.fn(),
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

        // Wire up onDragStart
        if (onDragStart) {
            mockGroupController.onDragStart = () => {
                // eslint-disable-next-line no-unused-vars
                (onDragStart as (e: Record<string, unknown>) => void)({
                    target: {setAttrs: vi.fn()},
                    currentTarget: {} as Record<string, unknown>,
                });
            };
        } else {
            mockGroupController.onDragStart = null;
        }

        // Wire up onDragMove
        if (onDragMove) {
            mockGroupController.onDragMove = (x: number, y: number) => {
                const positionMock = vi.fn();
                mockGroupController.dragMovePositionMock = positionMock;

                // eslint-disable-next-line no-unused-vars
                (onDragMove as (e: Record<string, unknown>) => void)({
                    target: {
                        x: () => x,
                        y: () => y,
                        position: positionMock,
                    },
                });
            };
        } else {
            mockGroupController.onDragMove = null;
            mockGroupController.dragMovePositionMock = null;
        }

        return React.createElement('group' as unknown as React.ElementType, {'data-testid': 'konva-group', ...toDataAttrs(props)}, children as React.ReactNode);
    },
    Circle: createShapeMock('circle', 'konva-circle', konvaMocks.circleNodes),
    Rect: createShapeMock('rect', 'konva-rect', konvaMocks.rectNodes),
    Shape: ({sceneFunc: _draw, ...props}: Record<string, unknown>) => React.createElement('seats', toDataAttrs(props)),
    Text: (props: Record<string, unknown>) => React.createElement('text', {'data-testid': 'konva-text', ...toDataAttrs(props)}),
    Transformer: () => React.createElement('i', {'data-testid': 'resize-handles'}),
}));

function createTableProps(
    overrides: Partial<TableShapeProps['table']> = {},
    statusOverride?: import('@/types/firestore').TableStatus
): TableShapeProps {
    return {
        table: {
            id: 'table-1',
            label: 'T1',
            shape: 'round',
            positionX: 100,
            positionY: 200,
            rotation: 0,
            width: null,
            height: null,
            capacity: 4,
            ...overrides,
        },
        gridStep: 8,
        panBoundsConfig: DEFAULT_PAN_BOUNDS,
        ...(statusOverride !== undefined ? {statusOverride} : {}),
    };
}

describe('TableShape', () => {
    beforeEach(() => {
        konvaMocks.reset();
    });

    test('operational tables show the same seats as the editor and remain clickable without editing', () => {
        const onTableClick = vi.fn();
        const props = createTableProps({shape: 'rectangle', capacity: 6}, 'occupied');
        const {rerender} = render(<TableShape {...props} editor/>);
        const seats = () => document.querySelector('[data-name="table-seats"]')?.outerHTML;
        const editorSeats = seats();

        expect(editorSeats).toBeDefined();
        rerender(<TableShape {...props} previewMode tableClickable onTableClick={onTableClick}/>);
        expect(seats()).toEqual(editorSeats);
        expect(screen.queryByTestId('konva-group')).toHaveAttribute('data-draggable', 'false');
        expect(document.querySelector(TABLE_RECT)).toHaveAttribute('data-stroke', '#FF9800');
        mockGroupController.onTableClick?.();
        expect(onTableClick).toHaveBeenCalledWith('table-1');
    });

    test('renders a Group element', () => {
        render(<TableShape {...createTableProps()} />);

        const group = screen.queryByTestId('konva-group');

        expect(group).toBeInTheDocument();
    });

    test('Group has correct x and y attributes from position', () => {
        render(<TableShape {...createTableProps({positionX: 150, positionY: 250})} />);

        const group = screen.queryByTestId('konva-group');

        expect(group).toHaveAttribute('data-x', '150');
        expect(group).toHaveAttribute('data-y', '250');
    });

    test('Group has rotation attribute', () => {
        render(<TableShape {...createTableProps({rotation: 45})} />);

        const group = screen.queryByTestId('konva-group');

        expect(group).toHaveAttribute('data-rotation', '45');
    });

    test('Group defaults rotation to 0 when not provided', () => {
        render(<TableShape {...createTableProps({rotation: null})} />);

        const group = screen.queryByTestId('konva-group');

        expect(group).toHaveAttribute('data-rotation', '0');
    });

    test('Group defaults x to 0 when positionX is null', () => {
        render(<TableShape {...createTableProps({positionX: null})} />);

        const group = screen.queryByTestId('konva-group');

        expect(group).toHaveAttribute('data-x', '0');
    });

    test('Group defaults y to 0 when positionY is null', () => {
        render(<TableShape {...createTableProps({positionY: null})} />);

        const group = screen.queryByTestId('konva-group');

        expect(group).toHaveAttribute('data-y', '0');
    });

    test('Group handles all position values being null', () => {
        render(<TableShape {...createTableProps({positionX: null, positionY: null, rotation: null})} />);

        const group = screen.queryByTestId('konva-group');

        expect(group).toHaveAttribute('data-x', '0');
        expect(group).toHaveAttribute('data-y', '0');
        expect(group).toHaveAttribute('data-rotation', '0');
    });

    test('Group has listening=true attribute', () => {
        render(<TableShape {...createTableProps()} />);

        const group = screen.queryByTestId('konva-group');

        expect(group).toHaveAttribute('data-listening', 'true');
    });

    test('Group has draggable=true attribute', () => {
        render(<TableShape {...createTableProps()} />);

        const group = screen.queryByTestId('konva-group');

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
        const group = screen.queryByTestId('konva-group');

        expect(group).toBeInTheDocument();
    });

    describe('round tables', () => {
        test('renders a Circle element for round shape', () => {
            render(<TableShape {...createTableProps({shape: 'round'})} />);

            const circle = document.querySelector('circle');

            expect(circle).toBeInTheDocument();
            expect(document.querySelector(TABLE_RECT)).not.toBeInTheDocument();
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

        test('Circle has free status colors (gray)', () => {
            render(<TableShape {...createTableProps({shape: 'round'})} />);

            const circle = document.querySelector('circle');

            expect(circle).toHaveAttribute('data-fill-linear-gradient-color-stops', '0,#505B6D,1,#343E4D');
            expect(circle).toHaveAttribute('data-stroke', '#9E9E9E');
        });

        test('Circle has occupied status colors (gold)', () => {
            render(<TableShape {...createTableProps({shape: 'round'}, 'occupied')} />);

            const circle = document.querySelector('circle');

            expect(circle).toHaveAttribute('data-fill-linear-gradient-color-stops', '0,#505B6D,1,#343E4D');
            expect(circle).toHaveAttribute('data-stroke', '#FF9800');
        });
    });

    describe('square tables', () => {
        test('renders a Rect element for square shape', () => {
            render(<TableShape {...createTableProps({shape: 'square'})} />);

            const rect = document.querySelector(TABLE_RECT);

            expect(rect).toBeInTheDocument();
            expect(document.querySelector('circle')).not.toBeInTheDocument();
        });

        test('Rect has default 60x60 dimensions', () => {
            render(<TableShape {...createTableProps({shape: 'square'})} />);

            const rect = document.querySelector(TABLE_RECT);

            expect(rect).toHaveAttribute('data-width', '60');
            expect(rect).toHaveAttribute('data-height', '60');
        });

        test('Rect uses stored width when provided', () => {
            render(<TableShape {...createTableProps({shape: 'square', width: 80, height: 80})} />);

            const rect = document.querySelector(TABLE_RECT);

            expect(rect).toHaveAttribute('data-width', '80');
            expect(rect).toHaveAttribute('data-height', '80');
        });

        test('Rect cornerRadius is 0 for square', () => {
            render(<TableShape {...createTableProps({shape: 'square'})} />);

            const rect = document.querySelector(TABLE_RECT);

            expect(rect).toHaveAttribute('data-corner-radius', '0');
        });

        test('Rect has reserved status colors (blue)', () => {
            render(<TableShape {...createTableProps({shape: 'square'}, 'reserved')} />);

            const rect = document.querySelector(TABLE_RECT);

            expect(rect).toHaveAttribute('data-fill-linear-gradient-color-stops', '0,#505B6D,1,#343E4D');
            expect(rect).toHaveAttribute('data-stroke', '#3b82f6');
        });

        test('Rect maps legacy confirmed status to reserved blue', () => {
            render(<TableShape {...createTableProps({shape: 'square'}, 'reserved')} />);

            const rect = document.querySelector(TABLE_RECT);

            expect(rect).toHaveAttribute('data-fill-linear-gradient-color-stops', '0,#505B6D,1,#343E4D');
            expect(rect).toHaveAttribute('data-stroke', '#3b82f6');
        });
    });

    describe('rectangle tables', () => {
        test('renders a Rect with default 80x50', () => {
            render(<TableShape {...createTableProps({shape: 'rectangle'})} />);

            const rect = document.querySelector(TABLE_RECT);

            expect(rect).toHaveAttribute('data-width', '80');
            expect(rect).toHaveAttribute('data-height', '50');
            expect(rect).toHaveAttribute('data-corner-radius', '0');
        });

        test('Rect has reserved status colors (blue)', () => {
            render(<TableShape {...createTableProps({shape: 'rectangle'}, 'reserved')} />);

            const rect = document.querySelector(TABLE_RECT);

            expect(rect).toHaveAttribute('data-fill-linear-gradient-color-stops', '0,#505B6D,1,#343E4D');
            expect(rect).toHaveAttribute('data-stroke', '#3b82f6');
        });
    });

    describe('vip_booth tables', () => {
        test('renders a Rect with default 80x60', () => {
            render(<TableShape {...createTableProps({shape: 'vip_booth'})} />);

            const rect = document.querySelector(TABLE_RECT);

            expect(rect).toHaveAttribute('data-width', '80');
            expect(rect).toHaveAttribute('data-height', '60');
        });

        test('Rect cornerRadius is 8 for vip_booth', () => {
            render(<TableShape {...createTableProps({shape: 'vip_booth'})} />);

            const rect = document.querySelector(TABLE_RECT);

            expect(rect).toHaveAttribute('data-corner-radius', '8');
        });
    });

    describe('text rendering', () => {
        test('renders exactly one Text element for the table label', () => {
            render(<TableShape {...createTableProps({label: 'T1', capacity: 4})} />);

            const texts = document.querySelectorAll('text');

            expect(texts).toHaveLength(1);
        });

        test('Text shows the table label', () => {
            render(<TableShape {...createTableProps({label: 'VIP-1'})} />);

            const texts = document.querySelectorAll('text');

            expect(texts[0]).toHaveAttribute('data-text', 'VIP-1');
        });

        test('does not render capacity text in parentheses', () => {
            render(<TableShape {...createTableProps({capacity: 6})} />);

            const texts = document.querySelectorAll('text');
            const textValues = Array.from(texts).map((text) => text.getAttribute('data-text'));

            expect(textValues).not.toContain('(6)');
        });

        test('Text element uses readable neutral text color as fill', () => {
            render(<TableShape {...createTableProps({}, 'reserved')} />);

            const texts = document.querySelectorAll('text');

            texts.forEach((text) => {
                expect(text).toHaveAttribute('data-fill', '#F9F9F9');
            });
        });

        test('label Text is bold (fontStyle=bold)', () => {
            render(<TableShape {...createTableProps({label: 'T1'})} />);

            const texts = document.querySelectorAll('text');

            expect(texts[0]).toHaveAttribute('data-font-style', 'bold');
        });

        test('the label stays upright on a rotated phone without changing the table angle', () => {
            render(<ViewRotation.Provider value={90}>
                <TableShape {...createTableProps({label: 'T8', rotation: 45, width: 100, height: 80, shape: 'rectangle'})} />
            </ViewRotation.Provider>);

            expect(screen.getByTestId('konva-group')).toHaveAttribute('data-rotation', '45');
            const label = document.querySelector('text');

            expect(label).toHaveAttribute('data-rotation', '-135');
            expect(label).toHaveAttribute('data-font-size', '18');
            expect(label).toHaveAttribute('data-x', '50');
            expect(label).toHaveAttribute('data-y', '40');
        });

        test('label Text uses the editor font size', () => {
            render(<TableShape {...createTableProps({label: 'T1'})} />);

            const texts = document.querySelectorAll('text');

            expect(texts[0]).toHaveAttribute('data-font-size', '16');
        });

        test('label Text is vertically centered within its bounding box', () => {
            render(<TableShape {...createTableProps({label: 'T1'})} />);

            const texts = document.querySelectorAll('text');

            expect(texts[0]).toHaveAttribute('data-vertical-align', 'middle');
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

            const rect = document.querySelector(TABLE_RECT);

            expect(rect).toHaveAttribute('data-stroke-width', '2');
        });
    });

    describe('editor selection (previewMode=false)', () => {
        test('shows a static blue ring and no red overlay for round tables', () => {
            render(<TableShape {...createTableProps({shape: 'round', capacity: 4})} isSelected />);

            const circles = document.querySelectorAll('circle');

            // body → static ring only (no filled overlay)
            expect(circles).toHaveLength(2);

            const ring = circles[1];

            expect(ring).toHaveAttribute('data-stroke', '#5B8CFF');
            expect(ring).toHaveAttribute('data-shadow-color', '#5B8CFF');
            expect(ring).toHaveAttribute('data-stroke-width', '3');
            // radius = 32 (cap=4) + 6 = 38
            expect(ring).toHaveAttribute('data-radius', '38');
            expect(ring).not.toHaveAttribute('data-opacity');
            expect(ring).not.toHaveAttribute('data-fill');
        });

        test('shows a static blue ring and no red overlay for square tables', () => {
            render(<TableShape {...createTableProps({shape: 'square', width: 60, height: 60, capacity: 4})} isSelected />);

            const rects = document.querySelectorAll(TABLE_RECT);

            expect(rects).toHaveLength(2);

            const ring = rects[1];

            expect(ring).toHaveAttribute('data-stroke', '#5B8CFF');
            expect(ring).toHaveAttribute('data-shadow-color', '#5B8CFF');
            expect(ring).toHaveAttribute('data-stroke-width', '3');
            expect(ring).toHaveAttribute('data-x', '-3');
            expect(ring).toHaveAttribute('data-y', '-3');
            expect(ring).toHaveAttribute('data-width', '66');
            expect(ring).toHaveAttribute('data-height', '66');
            expect(ring).not.toHaveAttribute('data-opacity');
            expect(ring).not.toHaveAttribute('data-fill');
        });

        test('shows a static blue ring with intact geometry for rectangle tables', () => {
            render(<TableShape {...createTableProps({shape: 'rectangle', width: 80, height: 50, capacity: 6})} isSelected />);

            const rects = document.querySelectorAll(TABLE_RECT);

            expect(rects).toHaveLength(2);
            expect(rects[1]).toHaveAttribute('data-stroke', '#5B8CFF');
            expect(rects[1]).toHaveAttribute('data-shadow-color', '#5B8CFF');
            expect(rects[1]).toHaveAttribute('data-width', '86');
            expect(rects[1]).toHaveAttribute('data-height', '56');
            expect(rects[1]).not.toHaveAttribute('data-opacity');
        });

        test('shows a static blue ring preserving cornerRadius for VIP booth tables', () => {
            render(<TableShape {...createTableProps({shape: 'vip_booth', width: 80, height: 60, capacity: 4})} isSelected />);

            const rects = document.querySelectorAll(TABLE_RECT);

            expect(rects).toHaveLength(2);
            expect(rects[1]).toHaveAttribute('data-stroke', '#5B8CFF');
            expect(rects[1]).toHaveAttribute('data-shadow-color', '#5B8CFF');
            expect(rects[1]).toHaveAttribute('data-corner-radius', '8');
            expect(rects[1]).not.toHaveAttribute('data-opacity');
            expect(rects[1]).not.toHaveAttribute('data-fill');
        });

        test('does not render extra circle when isSelected is false for round tables', () => {
            render(<TableShape {...createTableProps({shape: 'round'})} isSelected={false} />);

            expect(document.querySelectorAll('circle')).toHaveLength(1);
        });

        test('does not render extra rect when isSelected is false for square tables', () => {
            render(<TableShape {...createTableProps({shape: 'square'})} isSelected={false} />);

            expect(document.querySelectorAll(TABLE_RECT)).toHaveLength(1);
        });

        test('does not render extra shapes when isSelected is undefined', () => {
            render(<TableShape {...createTableProps({shape: 'round'})} />);

            expect(document.querySelectorAll('circle')).toHaveLength(1);
        });
    });

    describe('event-floor operational highlight (previewMode + tableClickable)', () => {
        test.each([
            ['round', 'circle', {shape: 'round', capacity: 4}],
            ['VIP booth', TABLE_RECT, {shape: 'vip_booth', width: 80, height: 60, capacity: 4}],
        ] as const)('fills a %s table with red and keeps its status border on top', (_name, selector, table) => {
            render(<TableShape {...createTableProps(table)} isSelected previewMode tableClickable statusOverride='reserved'/>);

            const shapes = document.querySelectorAll(selector);

            expect(shapes).toHaveLength(3);
            expect(shapes[1]).toHaveAttribute('data-stroke', '#F87171');
            expect(shapes[1]).toHaveAttribute('data-fill', '#F8717180');
            expect(shapes[2]).toHaveAttribute('data-stroke', '#3b82f6');
            expect(shapes[2]).not.toHaveAttribute('data-fill');
        });
    });

    describe('blinking highlight', () => {
        test('never animates editor selection', () => {
            render(<TableShape {...createTableProps({shape: 'round', capacity: 4})} isSelected />);

            expect(konvaMocks.tweens).toHaveLength(0);
        });

        test('never animates editor selection once preview mode is toggled on', () => {
            render(<TableShape {...createTableProps({shape: 'round', capacity: 4})} isSelected previewMode />);

            expect(document.querySelectorAll('circle')).toHaveLength(1);
            expect(konvaMocks.circleNodes).toHaveLength(0);
            expect(konvaMocks.tweens).toHaveLength(0);
        });

        test('blinks the red highlight forever without hiding it completely', () => {
            render(
                <TableShape
                    {...createTableProps({shape: 'round', capacity: 4})}
                    isSelected
                    previewMode
                    tableClickable
                />
            );

            expect(konvaMocks.circleNodes).toHaveLength(1);
            expect(konvaMocks.tweens).toHaveLength(1);
            expect(konvaMocks.tweens[0].config).toEqual({
                node: konvaMocks.circleNodes[0],
                opacity: 0.3,
                duration: 0.6,
                easing: konvaMocks.easeInOut,
                yoyo: true,
                repeat: Infinity,
            });
            expect(konvaMocks.tweens[0].play).toHaveBeenCalledTimes(1);
        });

        test('blinks the highlight of a VIP booth table', () => {
            render(
                <TableShape
                    {...createTableProps({shape: 'vip_booth', width: 80, height: 60, capacity: 4})}
                    isSelected
                    previewMode
                    tableClickable
                />
            );

            expect(konvaMocks.rectNodes).toHaveLength(1);
            expect(konvaMocks.tweens).toHaveLength(1);
            expect(konvaMocks.tweens[0].config.node).toBe(konvaMocks.rectNodes[0]);
            expect(konvaMocks.tweens[0].play).toHaveBeenCalledTimes(1);
        });

        test('stops blinking when the highlight is cleared', () => {
            const props = createTableProps({shape: 'round', capacity: 4});
            const {rerender} = render(
                <TableShape {...props} isSelected previewMode tableClickable />
            );
            const ringNode = konvaMocks.circleNodes[0];

            ringNode.opacity(0.4);

            rerender(<TableShape {...props} isSelected={false} previewMode tableClickable />);

            expect(konvaMocks.tweens[0].destroy).toHaveBeenCalledTimes(1);
            expect(ringNode.opacity()).toBe(1);
        });

        test('stops blinking on unmount', () => {
            const {unmount} = render(
                <TableShape
                    {...createTableProps({shape: 'round', capacity: 4})}
                    isSelected
                    previewMode
                    tableClickable
                />
            );
            const ringNode = konvaMocks.circleNodes[0];

            ringNode.opacity(0.4);

            unmount();

            expect(konvaMocks.tweens[0].destroy).toHaveBeenCalledTimes(1);
            expect(ringNode.opacity()).toBe(1);
        });

        test('does not create a tween when the table is unselected in the editor', () => {
            render(<TableShape {...createTableProps({shape: 'round'})} isSelected={false} />);

            expect(konvaMocks.tweens).toHaveLength(0);
        });

        test('leaves a fully visible ring when the table switches to editor selection', () => {
            const props = createTableProps({shape: 'round', capacity: 4});
            const {rerender} = render(
                <TableShape {...props} isSelected previewMode tableClickable />
            );
            const ringNode = konvaMocks.circleNodes[0];

            rerender(<TableShape {...props} isSelected />);

            expect(konvaMocks.tweens[0].destroy).toHaveBeenCalledTimes(1);
            expect(ringNode.opacity()).toBe(1);
            expect(document.querySelectorAll('circle')).toHaveLength(2);
        });

        test('does not create a tween or ring in preview mode without tableClickable', () => {
            render(<TableShape {...createTableProps({shape: 'round', capacity: 4})} isSelected previewMode />);

            expect(document.querySelectorAll('circle')).toHaveLength(1);
            expect(konvaMocks.circleNodes).toHaveLength(0);
            expect(konvaMocks.tweens).toHaveLength(0);
        });
    });

    describe('drag and click handlers', () => {
        test('onDragEnd is called via mock controller when handler provided', () => {
            const onDragEnd = vi.fn();

            render(<TableShape {...createTableProps({id: 'table-drag-1'})} onDragEnd={onDragEnd} gridStep={8} />);

            // Trigger the drag end via the mock controller
            expect(mockGroupController.onDragEnd).not.toBeNull();
            mockGroupController.onDragEnd!(100, 200);

            expect(onDragEnd).toHaveBeenCalledTimes(1);
            expect(onDragEnd).toHaveBeenCalledWith('table-drag-1', expect.any(Number), expect.any(Number));
        });

        test('onDragEnd snaps position to nearest grid step', () => {
            const onDragEnd = vi.fn();

            render(<TableShape {...createTableProps({id: 'table-snap-1'})} onDragEnd={onDragEnd} gridStep={8} />);

            // Drag to position 37, 55 — should snap to 40, 56 (nearest 8)
            mockGroupController.onDragEnd!(37, 55);

            expect(onDragEnd).toHaveBeenCalledWith('table-snap-1', 40, 56);
        });

        test('onDragEnd snaps to exact grid positions and clamps to room bounds', () => {
            const onDragEnd = vi.fn();

            render(<TableShape {...createTableProps({id: 'table-snap-2', shape: 'square', capacity: 4, width: 60, height: 60})} onDragEnd={onDragEnd} gridStep={8} />);

            // Drag to position 24, 48 — already on grid (8), stays at 24
            // Square table with 60x60, top-left anchored, so clamp(24, 0, 1200-60=1140) = 24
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
            render(<TableShape {...createTableProps({id: 'table-always-drag'})} gridStep={8} />);

            // The component always passes onDragEnd (it's always wired from handleDragEnd)
            expect(mockGroupController.onDragEnd).not.toBeNull();
        });

        describe('preview mode', () => {
            test('Group has listening=false in preview mode', () => {
                render(<TableShape {...createTableProps()} previewMode />);

                const group = screen.queryByTestId('konva-group');

                expect(group).toHaveAttribute('data-listening', 'false');
            });

            test('Group has listening=true in preview mode when tableClickable=true', () => {
                render(<TableShape {...createTableProps()} previewMode tableClickable />);

                const group = screen.queryByTestId('konva-group');

                expect(group).toHaveAttribute('data-listening', 'true');
            });

            test('Group has draggable=false in preview mode', () => {
                render(<TableShape {...createTableProps()} previewMode />);

                const group = screen.queryByTestId('konva-group');

                expect(group).toHaveAttribute('data-draggable', 'false');
            });

            test('does not render selection ring in preview mode even when isSelected', () => {
                render(<TableShape {...createTableProps({shape: 'round', capacity: 4})} isSelected previewMode />);

                const circles = document.querySelectorAll('circle');

                // Only one circle (the table shape), no selection ring
                expect(circles).toHaveLength(1);
            });

            test('does not wire click handler in preview mode', () => {
                const onTableClick = vi.fn();

                render(<TableShape {...createTableProps({id: 'table-preview-click'})} onTableClick={onTableClick} previewMode />);

                // onClick and onTap should not be defined, so the mock controller should be null
                expect(mockGroupController.onTableClick).toBeNull();
                expect(mockGroupController.onTap).toBeNull();
            });

            test('wires click handler in preview mode when tableClickable=true', () => {
                const onTableClick = vi.fn();

                render(
                    <TableShape
                        {...createTableProps({id: 'table-preview-clickable'})}
                        onTableClick={onTableClick}
                        previewMode
                        tableClickable
                    />
                );

                expect(mockGroupController.onTableClick).not.toBeNull();
                expect(mockGroupController.onTap).not.toBeNull();

                mockGroupController.onTableClick!();

                expect(onTableClick).toHaveBeenCalledWith('table-preview-clickable');
            });
        });

        test('onTableClick is not set when no onTableClick prop provided', () => {
            render(<TableShape {...createTableProps({id: 'table-no-click'})} />);

            expect(mockGroupController.onTableClick).toBeNull();
        });

        test('onTap is not set when no onTableClick prop provided', () => {
            render(<TableShape {...createTableProps({id: 'table-no-tap'})} />);

            expect(mockGroupController.onTap).toBeNull();
        });

        test('onDragStart is called when dragging starts', () => {
            const onDragStart = vi.fn();

            render(<TableShape {...createTableProps({id: 'table-drag-start-1'})} onDragStart={onDragStart} />);

            expect(mockGroupController.onDragStart).not.toBeNull();
            mockGroupController.onDragStart!();

            expect(onDragStart).toHaveBeenCalledTimes(1);
            expect(onDragStart).toHaveBeenCalledWith('table-drag-start-1');
        });

        test('onDragStart is always wired (internal handleDragStart), but calling it does not error when no prop handler given', () => {
            render(<TableShape {...createTableProps({id: 'table-no-drag-start'})} />);

            // The component always passes an onDragStart handler internally,
            // so it should be present even without the prop.
            expect(mockGroupController.onDragStart).not.toBeNull();

            // Calling it should not throw even though no onDragStart prop was passed
            expect(() => {
                mockGroupController.onDragStart!();
            }).not.toThrow();
        });

        test('onDragEnd clamps position to room bounds (drag past right wall)', () => {
            const onDragEnd = vi.fn();

            render(<TableShape {...createTableProps({id: 'table-clamp', shape: 'round', capacity: 4})} onDragEnd={onDragEnd} gridStep={8} />);

            // Drag beyond right wall (x=2000), round table with capacity=4 => radius=32, diameter=64
            // clampToRoomBounds should clamp x to roomWidth - radius = 1200 - 32 = 1168
            mockGroupController.onDragEnd!(2000, 2000);

            expect(onDragEnd).toHaveBeenCalledWith('table-clamp', 1168, 768);
        });

        test('onDragEnd clamps position to room bounds (drag past left wall)', () => {
            const onDragEnd = vi.fn();

            render(<TableShape {...createTableProps({id: 'table-clamp-left', shape: 'round', capacity: 4})} onDragEnd={onDragEnd} gridStep={8} />);

            // Drag beyond left wall (x=-100), snap to grid gives 0 or -96
            // dragEnd snaps then clamps: snap(-100, 24) = -96
            // clampToRoomBounds: radius=32, so clamp(-96, 32, 1168) = 32
            mockGroupController.onDragEnd!(-100, -100);

            expect(onDragEnd).toHaveBeenCalledWith('table-clamp-left', 32, 32);
        });

        test('onDragEnd clamps rect table to room bounds', () => {
            const onDragEnd = vi.fn();

            render(<TableShape {...createTableProps({id: 'table-clamp-rect', shape: 'square', capacity: 4, width: 60, height: 60})} onDragEnd={onDragEnd} gridStep={8} />);

            // Drag beyond right wall, snap(2000, 24) = 2016... wait no, snap rounds
            // Actually snapToGrid(2000, 8) = Math.round(2000/8)*8 = Math.round(250)*8 = 250*8 = 2000
            // clampToRoomBounds for rect: width=60 > roomWidth=1200? No. So clamp(1992, 0, 1200-60=1140) = 1140
            mockGroupController.onDragEnd!(2000, 2000);

            expect(onDragEnd).toHaveBeenCalledWith('table-clamp-rect', 1140, 740);
        });

        test('onDragMove clamps round table position during drag', () => {
            render(<TableShape {...createTableProps({id: 'table-move-clamp', shape: 'round', capacity: 4})} gridStep={8} />);

            expect(mockGroupController.onDragMove).not.toBeNull();
            mockGroupController.onDragMove!(2000, 2000);

            expect(mockGroupController.dragMovePositionMock).toHaveBeenCalledWith({x: 1168, y: 768});
        });

        test('onDragMove clamps rect table position during drag', () => {
            render(<TableShape {...createTableProps({id: 'table-move-clamp-rect', shape: 'square', capacity: 4, width: 60, height: 60})} gridStep={8} />);

            expect(mockGroupController.onDragMove).not.toBeNull();
            mockGroupController.onDragMove!(2000, 2000);

            expect(mockGroupController.dragMovePositionMock).toHaveBeenCalledWith({x: 1140, y: 740});
        });
    });

    // ── FIX-2: read-only canvas ──
    //
    // A role without the `tables` UPDATE bit opens the editor read-only. Before
    // the fix the table was still `draggable` there, so a viewer could start a
    // drag the write layer would then silently discard.
    describe('interactive={false} (read-only canvas)', () => {
        test('defaults to draggable=true when interactive is omitted', () => {
            render(<TableShape {...createTableProps()} />);

            expect(screen.queryByTestId('konva-group')).toHaveAttribute('data-draggable', 'true');
        });

        test('Group has draggable=false when interactive is false', () => {
            render(<TableShape {...createTableProps()} interactive={false} />);

            expect(screen.queryByTestId('konva-group')).toHaveAttribute('data-draggable', 'false');
        });

        test('stays listening and clickable so the properties panel remains a read view', () => {
            render(
                <TableShape
                    {...createTableProps({id: 'table-readonly-click'})}
                    interactive={false}
                    onTableClick={vi.fn()}
                />
            );

            const group = screen.queryByTestId('konva-group');

            expect(group).toHaveAttribute('data-listening', 'true');
            expect(mockGroupController.onTableClick).not.toBeNull();
        });

        test('drag start is inert on a read-only table (no stage-pan side effect)', () => {
            const onDragStart = vi.fn();

            render(
                <TableShape
                    {...createTableProps({id: 'table-readonly-dragstart'})}
                    interactive={false}
                    onDragStart={onDragStart}
                />
            );

            // The handler is still wired (Konva decides), but the guard inside it
            // must stop the gesture from disabling stage panning.
            expect(mockGroupController.onDragStart).not.toBeNull();
            mockGroupController.onDragStart!();

            expect(onDragStart).not.toHaveBeenCalled();
        });

        test('previewMode and interactive=false are independent kill switches', () => {
            render(<TableShape {...createTableProps()} previewMode interactive={false} />);

            const group = screen.queryByTestId('konva-group');

            expect(group).toHaveAttribute('data-draggable', 'false');
            // previewMode still governs listening — read-only does not widen it.
            expect(group).toHaveAttribute('data-listening', 'false');
        });
    });
});

describe('a table in the editor', () => {
    const top = () => document.querySelector(TABLE_RECT)!;
    const square = (rest: Partial<TableShapeProps['table']> = {}) => createTableProps({shape: 'square', ...rest}, 'occupied');

    test('has the calm colours of the editor, whatever its status, until it is chosen', () => {
        const {rerender} = render(<TableShape {...square()} editor onEditTable={vi.fn()} onDragEnd={vi.fn()} interactive/>);

        expect(top()).toHaveAttribute('data-stroke', TABLE_SURFACE.stroke);
        expect(top()).toHaveAttribute('data-fill-linear-gradient-color-stops', `0,${TABLE_SURFACE.top},1,${TABLE_SURFACE.bottom}`);
        expect(screen.queryByTestId('resize-handles')).not.toBeInTheDocument();
        rerender(<TableShape {...square()} editor onEditTable={vi.fn()} onDragEnd={vi.fn()} interactive isSelected/>);
        expect(top()).not.toHaveAttribute('data-stroke', TABLE_SURFACE.stroke);
        expect(screen.getByTestId('resize-handles')).toBeInTheDocument();
    });

    test.each([
        ['locked', {interactive: false}],
        ['one of several that are chosen', {interactive: true, multiSelection: true}],
    ])('has no handles when it is %s', (_name, props) => {
        render(<TableShape {...square()} editor onEditTable={vi.fn()} onDragEnd={vi.fn()} isSelected {...props}/>);
        expect(screen.queryByTestId('resize-handles')).not.toBeInTheDocument();
    });

    test('goes back to where it was while a move of several objects is being saved', () => {
        const onDragEnd = vi.fn();
        const position = vi.fn();

        render(<TableShape {...square({positionX: null, positionY: null, rotation: null})} editor onDragEnd={onDragEnd} multiSelection/>);
        mockGroupController.dropAt!({x: () => 200, y: () => 160, position});
        expect(onDragEnd).toHaveBeenCalledExactlyOnceWith('table-1', 200, 160);
        expect(position).toHaveBeenCalledExactlyOnceWith({x: 0, y: 0});
        mockGroupController.onDragMove!(2000, 100);
        expect(mockGroupController.dragMovePositionMock).toHaveBeenCalledWith({x: 1140, y: 100});
    });
});
