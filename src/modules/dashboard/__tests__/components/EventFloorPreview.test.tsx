import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {render as renderWithTheme, screen, waitFor, within, fireEvent} from '@testing-library/react';

import {ThemeProvider} from '@mui/material/styles';

import {theme, lightTheme} from '@utils/mui/theme';
import {TABLE_SURFACE, DEFAULT_STATUS_COLORS} from '@modules/floorEditor/utils/tableUtils';
import EventFloorPreview, {PREVIEW_MAX_HEIGHT} from '@modules/dashboard/components/EventFloorPreview';
import type {GuestProfile, ScheduleReservation, Table} from '@/types/firestore';

function render(ui: React.ReactElement) {
    return renderWithTheme(ui, {wrapper: ({children}) => <ThemeProvider theme={theme}>{children}</ThemeProvider>});
}

const mockUseFloorRotation = vi.hoisted(() => vi.fn());

vi.mock('@modules/floorEditor/hooks/useFloorRotation', () => ({
    useFloorRotation: (...args: unknown[]) => mockUseFloorRotation(...args),
}));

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
 * What a table looks like is in its own style, the frame around the floor in a class.
 *
 * happy-dom's getComputedStyle does not resolve clamp() or shorthand-border
 * color interactions reliably, so assert against the emotion-generated
 * stylesheet rule for the element's class instead.
 */
function getRuleStyle(element: HTMLElement, property: string): string | null {
    const own = element.style.getPropertyValue(property);

    if (own) return own;

    if (!element.className) return null;
    const className = element.className.split(' ').pop();

    for (const sheet of Array.from(document.styleSheets)) {
        let cssRules: CSSRule[];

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
    test('previews only the selected level and opens that same level', () => {
        const onOpenFloor = vi.fn();
        const upstairs = {canvasWidth: 2000, canvasHeight: 800, gridStep: 24, backgroundColor: '#222222'};

        render(<EventFloorPreview bookings={[]} floorMap={{...mockFloorMap, secondLevel: upstairs}} statusMap={{}}
            tables={[makeTable({id: 'one', label: 'Ground'}), makeTable({id: 'two', level: 2, label: 'Upper', positionX: 1500})]}
            onOpenFloor={onOpenFloor}/>);
        expect(screen.getByText('Ground')).toBeInTheDocument();
        expect(screen.queryByText('Upper')).toBeNull();
        fireEvent.click(screen.getByRole('button', {name: 'Floor 2'}));
        expect(screen.getByText('Upper')).toBeInTheDocument();
        expect(screen.queryByText('Ground')).toBeNull();
        fireEvent.click(screen.getByRole('button', {name: 'Open Floor Map'}));
        expect(onOpenFloor).toHaveBeenCalledWith(2);
    });

    beforeEach(() => {
        vi.clearAllMocks();
        mockUseFloorRotation.mockReturnValue({rotation: 0});
        // width 500 / canvas 1000×800 → scale = min(2, 0.5, 0.75) = 0.5,
        // boxHeight = 800 × 0.5 = 400. Height is always 0 — the frame height
        // must come from canvas × scale (never containerSize.height).
        mockUseContainerSize.mockReturnValue({width: 500, height: 0, ref: vi.fn()});
    });

    test('keeps an angled table label upright at a manual zero turn on mobile', () => {
        mockUseFloorRotation.mockReturnValue({mobile: true, rotation: 0, rotate: vi.fn()});
        render(<EventFloorPreview bookings={[]} floorMap={mockFloorMap}
            tables={[makeTable({id: 'a', label: 'Seat A', rotation: 45})]} statusMap={{}}/>);

        expect(screen.getByText('Seat A')).toHaveStyle({transform: 'rotate(-45deg)'});
    });

    test('the word about an empty floor can be read on a turned one too', () => {
        mockUseFloorRotation.mockReturnValue({mobile: true, rotation: 90, rotate: vi.fn()});
        render(<EventFloorPreview bookings={[]} floorMap={mockFloorMap} tables={[]} statusMap={{}}/>);

        const notice = screen.getByText('No tables on this floor map').parentElement!;

        expect(getRuleStyle(notice, 'transform')).toBe('rotate(-90deg)');
    });

    test('a search switches to the level of the table it finds, and back', () => {
        const upstairs = {canvasWidth: 1000, canvasHeight: 800, gridStep: 24, backgroundColor: '#222222'};
        const levelOf = (name: string) => screen.getByRole('button', {name}).getAttribute('aria-pressed');

        render(<EventFloorPreview bookings={[]} floorMap={{...mockFloorMap, secondLevel: upstairs}} statusMap={{}}
            tables={[makeTable({id: 'one', label: 'Ground'}), makeTable({id: 'two', level: 2, label: 'Upper'})]}/>);
        const search = screen.getByPlaceholderText('Search for tables');

        fireEvent.change(search, {target: {value: 'Upper'}});
        expect([levelOf('Floor 1'), levelOf('Floor 2')]).toEqual(['false', 'true']);
        fireEvent.change(search, {target: {value: 'Ground'}});
        expect([levelOf('Floor 1'), levelOf('Floor 2')]).toEqual(['true', 'false']);
    });

    test.each([90, 180, 270])('fits the phone preview at %i degrees and keeps labels upright', (rotation) => {
        const rotate = vi.fn();
        const sideways = rotation !== 180;
        const area = {id: 'area', type: 'vipArea' as const, x: 0, y: 0, width: 300, height: 150, rotation: 0, locked: false};

        mockUseFloorRotation.mockReturnValue({rotation, rotate, mobile: true});
        render(<EventFloorPreview bookings={[]} floorMap={{...mockFloorMap, decorElements: [area]}}
            tables={[makeTable({id: 'a', label: 'Seat A', rotation: 90})]} statusMap={{}}/>);

        expect(mockUseFloorRotation).toHaveBeenCalledWith('map-1', 1, 1000, 800, 500, PREVIEW_MAX_HEIGHT);
        const frame = screen.getByRole('img');

        expect(getRuleStyle(frame, 'max-width')).toBe(sideways ? '480px' : '500px');
        expect(getRuleStyle(frame, 'height')).toBe(sideways ? '600px' : '400px');
        expect(frame.firstElementChild).toHaveStyle({transform: `translate(-50%, -50%) rotate(${rotation}deg)`});
        expect(screen.getByText('Seat A')).toHaveStyle({transform: `rotate(${-rotation - 90}deg)`});
        const areaSvg = screen.getByText('VIP Area').closest('svg');

        expect(areaSvg).toHaveAttribute('viewBox', sideways ? '0 0 150 300' : '0 0 300 150');
        expect(areaSvg?.parentElement).toHaveStyle({transform: `translate(-50%, -50%) rotate(${-rotation}deg)`});
        fireEvent.click(screen.getByRole('button', {name: 'Rotate floor clockwise'}));
        expect(rotate).toHaveBeenCalledOnce();
    });

    test('renders title, canvas frame with aria role, and legend', () => {
        render(
            <EventFloorPreview bookings={[]}
                floorMap={mockFloorMap}
                tables={[makeTable({id: 't-1'})]}
                statusMap={{}} onOpenFloor={vi.fn()}
            />
        );

        expect(screen.getByText('FLOOR PREVIEW')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Rotate floor clockwise'})).toBeNull();
        const frame = screen.getByRole('img');
        expect(frame).toHaveAttribute('aria-label', 'Floor preview: Main Floor');
        expect(screen.getByText('Free')).toBeInTheDocument();
        expect(screen.getByText('Reserved')).toBeInTheDocument();
        expect(screen.getByText('Occupied')).toBeInTheDocument();
    });

    test('scales and rotates the seats alongside status-colored tabletops', () => {
        render(<EventFloorPreview bookings={[]} floorMap={mockFloorMap} statusMap={{a: 'reserved', b: 'occupied'}} tables={[
            makeTable({id: 'a', label: 'A', shape: 'rectangle', capacity: 6, rotation: 90}),
            makeTable({id: 'b', label: 'B', shape: 'vip_booth', positionX: 450}),
        ]}/>);
        const frame = screen.getByRole('img');
        const seats = [...frame.querySelectorAll<HTMLElement>('[data-seats]')];

        expect(seats.map((element) => element.dataset.seats)).toEqual(['a', 'b']);
        expect(seats[0]!.style.transform).toMatch(/^rotate\(90deg\) scale\(0\.5\)/);
        expect(getRuleStyle(getShapeForLabel('A'), 'border-color')).toBe(DEFAULT_STATUS_COLORS.reserved.stroke);
        expect(getRuleStyle(getShapeForLabel('B'), 'border-color')).toBe(DEFAULT_STATUS_COLORS.occupied.stroke);
    });

    test('uses the editor diameter and rotated bounds when centering the preview', () => {
        render(<EventFloorPreview bookings={[]} floorMap={mockFloorMap} statusMap={{}} tables={[
            makeTable({id: 'round', label: 'T1', diameter: 120}),
            makeTable({id: 'rect', label: 'T2', shape: 'rectangle', positionX: 1000, rotation: 90}),
        ]}/>);
        expect(getRuleStyle(getShapeForLabel('T1'), 'width')).toBe('60px');
        expect(getRuleStyle(getShapeForLabel('T2'), 'transform')).toBe('rotate(90deg)');
    });

    test('renders round tables with 50% border radius', () => {
        render(
            <EventFloorPreview bookings={[]}
                floorMap={mockFloorMap}
                tables={[makeTable({id: 't-1'})]}
                statusMap={{}} onOpenFloor={vi.fn()}
            />
        );

        const shape = getShapeForLabel('Table 1');
        expect(getRuleStyle(shape, 'border-radius')).toBe('50%');
        expect(shape).toHaveAttribute('aria-hidden', 'true');
    });

    test('renders vip_booth tables with scaled corner radius', () => {
        const vipTable = makeTable({id: 't-1', shape: 'vip_booth', width: 80, height: 60});
        render(
            <EventFloorPreview bookings={[]}
                floorMap={mockFloorMap}
                tables={[vipTable]}
                statusMap={{}} onOpenFloor={vi.fn()}
            />
        );

        // containerWidth 500 / canvasWidth 1000 → scale 0.5 → radius = 8 * 0.5 = 4
        const shape = getShapeForLabel('Table 1');
        expect(getRuleStyle(shape, 'border-radius')).toBe('4px');
    });

    test('scales and centers a square table via content bounding-box offsets', () => {
        // Square 80×80 at (100,100), scale 0.5:
        // contentMinX=100, contentMinY=100 → offsetX=(500-40)/2-50=180,
        // offsetY=(400-40)/2-50=130 → left=50+180=230, top=50+130=180
        const squareTable = makeTable({id: 't-1', shape: 'square', width: 80, height: 80});
        render(
            <EventFloorPreview bookings={[]}
                floorMap={mockFloorMap}
                tables={[squareTable]}
                statusMap={{}} onOpenFloor={vi.fn()}
            />
        );

        const shape = getShapeForLabel('Table 1');
        expect(getRuleStyle(shape, 'left')).toBe('230px');
        expect(getRuleStyle(shape, 'top')).toBe('180px');
        expect(getRuleStyle(shape, 'width')).toBe('40px');   // 80 * 0.5
        expect(getRuleStyle(shape, 'height')).toBe('40px');  // 80 * 0.5
    });

    test('centers a round table using its center anchor (Konva parity)', () => {
        // Round capacity 4 → radius 32, width 64 at (100,100), scale 0.5:
        // anchorOffset 32 → x0=y0=68 → offsetX=(500-32)/2-34=200,
        // offsetY=(400-32)/2-34=150 → left=34+200=234, top=34+150=184
        render(
            <EventFloorPreview bookings={[]}
                floorMap={mockFloorMap}
                tables={[makeTable({id: 't-1'})]}
                statusMap={{}} onOpenFloor={vi.fn()}
            />
        );

        const shape = getShapeForLabel('Table 1');
        expect(getRuleStyle(shape, 'left')).toBe('234px');
        expect(getRuleStyle(shape, 'top')).toBe('184px');
        expect(getRuleStyle(shape, 'width')).toBe('32px');  // 64 * 0.5
        expect(getRuleStyle(shape, 'height')).toBe('32px'); // 64 * 0.5
    });

    test('centers a multi-table cluster symmetrically via content bounding-box', () => {
        // t1 square 40×40 at (50,50); t2 square 80×80 at (200,150); scale 0.5:
        // anchor-corrected rects (squares are top-left anchored): t1 [50,50,90,90],
        // t2 [200,150,280,230] → contentMinX=50, contentMinY=50, contentMaxX=280,
        // contentMaxY=230 → contentWidth=230, contentHeight=180 → scaled 115/90.
        // offsetX=(500-115)/2-25=167.5; offsetY=(400-90)/2-25=130.
        // t1 left=25+167.5=192.5, top=25+130=155;
        // t2 left=100+167.5=267.5, top=75+130=205.
        const tables = [
            makeTable({
                id: 't-1',
                label: 'Table A',
                shape: 'square',
                width: 40,
                height: 40,
                positionX: 50,
                positionY: 50,
            }),
            makeTable({
                id: 't-2',
                label: 'Table B',
                shape: 'square',
                width: 80,
                height: 80,
                positionX: 200,
                positionY: 150,
            }),
        ];
        render(
            <EventFloorPreview bookings={[]}
                floorMap={mockFloorMap}
                tables={tables}
                statusMap={{}} onOpenFloor={vi.fn()}
            />
        );

        const shapeA = getShapeForLabel('Table A');
        const shapeB = getShapeForLabel('Table B');
        expect(shapeA).toBeInTheDocument();
        expect(shapeB).toBeInTheDocument();

        const leftA = getRuleStyle(shapeA, 'left');
        const topA = getRuleStyle(shapeA, 'top');
        const leftB = getRuleStyle(shapeB, 'left');
        const topB = getRuleStyle(shapeB, 'top');
        expect(leftA).toBe('192.5px');
        expect(topA).toBe('155px');
        expect(leftB).toBe('267.5px');
        expect(topB).toBe('205px');

        // Scaled dimensions: t1 40*0.5=20, t2 80*0.5=40.
        const widthA = getRuleStyle(shapeA, 'width');
        const widthB = getRuleStyle(shapeB, 'width');
        const heightB = getRuleStyle(shapeB, 'height');
        expect(widthA).toBe('20px');
        expect(getRuleStyle(shapeA, 'height')).toBe('20px');
        expect(widthB).toBe('40px');
        expect(heightB).toBe('40px');

        // Symmetry: the leftmost edge of t1 and the rightmost edge of t2 are
        // equidistant from the 500px-wide frame (±1px tolerance). Same vertical:
        // top of t1 vs bottom of t2 within the 400px box.
        const frameWidth = 500;
        const boxHeight = 400;
        const leftGap = parseFloat(leftA!);
        const rightGap = frameWidth - (parseFloat(leftB!) + parseFloat(widthB!));
        expect(Math.abs(leftGap - rightGap)).toBeLessThanOrEqual(1);
        const topGap = parseFloat(topA!);
        const bottomGap = boxHeight - (parseFloat(topB!) + parseFloat(heightB!));
        expect(Math.abs(topGap - bottomGap)).toBeLessThanOrEqual(1);
    });

    test('light mode keeps the editor outline even for reserved tables', () => {
        renderWithTheme(
            <ThemeProvider theme={lightTheme}>
                <EventFloorPreview bookings={[]} floorMap={mockFloorMap} tables={[makeTable({id: 't-1'})]}
                    statusMap={{'t-1': 'reserved'}} onOpenFloor={vi.fn()} />
            </ThemeProvider>
        );
        expect(getRuleStyle(getShapeForLabel('Table 1'), 'border-color')).toBe(TABLE_SURFACE.stroke);
    });

    test('uses status colors from DEFAULT_STATUS_COLORS', () => {
        render(
            <EventFloorPreview bookings={[]}
                floorMap={mockFloorMap}
                tables={[makeTable({id: 't-1'})]}
                statusMap={{'t-1': 'reserved'}} onOpenFloor={vi.fn()}
            />
        );

        const shape = getShapeForLabel('Table 1');
        expect(getRuleStyle(shape, 'border-color')).toBe(DEFAULT_STATUS_COLORS.reserved.stroke);
    });

    test('defaults tables with no status entry to free', () => {
        render(
            <EventFloorPreview bookings={[]}
                floorMap={mockFloorMap}
                tables={[makeTable({id: 't-1'})]}
                statusMap={{}} onOpenFloor={vi.fn()}
            />
        );

        const shape = getShapeForLabel('Table 1');
        expect(getRuleStyle(shape, 'border-color')).toBe(DEFAULT_STATUS_COLORS.free.stroke);
    });

    test('scales border width by status at scale 0.5 (free 1px, active 2px)', () => {
        render(
            <EventFloorPreview bookings={[]}
                floorMap={mockFloorMap}
                tables={[makeTable({id: 't-1'})]}
                statusMap={{'t-1': 'reserved'}} onOpenFloor={vi.fn()}
            />
        );

        // Math.max(1, Math.round(3 * 0.5)) = 2px
        expect(getRuleStyle(getShapeForLabel('Table 1'), 'border-width')).toBe('2px');

        mockUseContainerSize.mockReturnValue({width: 500, height: 0, ref: vi.fn()});
        render(
            <EventFloorPreview bookings={[]}
                floorMap={mockFloorMap}
                tables={[makeTable({id: 't-2', label: 'Free Table'})]}
                statusMap={{}} onOpenFloor={vi.fn()}
            />
        );

        // Math.max(1, Math.round(2 * 0.5)) = 1px
        expect(getRuleStyle(getShapeForLabel('Free Table'), 'border-width')).toBe('1px');
    });

    test('never emits a border shorthand — longhands only (regression guard)', () => {
        render(
            <EventFloorPreview bookings={[]}
                floorMap={mockFloorMap}
                tables={[makeTable({id: 't-1'})]}
                statusMap={{'t-1': 'reserved'}} onOpenFloor={vi.fn()}
            />
        );

        const shape = getShapeForLabel('Table 1');
        expect(getRuleStyle(shape, 'border-color')).toBe(DEFAULT_STATUS_COLORS.reserved.stroke);
        expect(getRuleStyle(shape, 'border-style')).toBe('solid');
        expect(getRuleStyle(shape, 'border-width')).toBe('2px');
        // No shorthand rule anywhere for this class — a shorthand `border`
        // under a responsive media rule would reset border-color to currentColor.
        expect(getRuleStyle(shape, 'border')).toBeNull();
    });

    test('upscales small floors to fit the container (scale cap 2)', () => {
        // Canvas 200×200, container 500 → scale = min(2, 500/200, 600/200 = 3) = 2,
        // boxHeight = 200 × 2 = 400 (height-capped, not 500).
        // Frame width = 100% capped at 200×2 = 400px (max-width), centered via
        // mx: auto — happy-dom drops min(100%, Npx) declarations, so the frame
        // is asserted via max-width instead (identical browser behavior).
        // Square 80×80 at (100,100): offsetX = ((200-80)/2 - 100) × 2 = -80 →
        // left 120; offsetY = (400-160)/2 - 200 = -80 → top 120.
        mockUseContainerSize.mockReturnValue({width: 500, height: 0, ref: vi.fn()});
        const squareTable = makeTable({id: 't-1', shape: 'square', width: 80, height: 80});
        render(
            <EventFloorPreview bookings={[]}
                floorMap={{...mockFloorMap, canvasWidth: 200, canvasHeight: 200}}
                tables={[squareTable]}
                statusMap={{}} onOpenFloor={vi.fn()}
            />
        );

        const frame = screen.getByRole('img');
        expect(getRuleStyle(frame, 'max-width')).toBe('400px'); // min(100%, 200 * 2)
        const shape = getShapeForLabel('Table 1');
        expect(getRuleStyle(shape, 'left')).toBe('120px');
        expect(getRuleStyle(shape, 'top')).toBe('120px');
        expect(getRuleStyle(shape, 'width')).toBe('160px');  // 80 * 2
        expect(getRuleStyle(shape, 'height')).toBe('160px'); // 80 * 2
        expect(getRuleStyle(shape, 'border-width')).toBe('4px'); // Math.round(2 * 2)
        expect(getRuleStyle(screen.getByText('Table 1'), 'font-size')).toBe('32px'); // max(8, 16*2)
    });

    test('caps preview height at PREVIEW_MAX_HEIGHT on wide containers', () => {
        // Canvas 1000×800, container 1200 → scale = min(2, 1200/1000, 600/800) = 0.75
        // → boxHeight = 800 × 0.75 = 600 = PREVIEW_MAX_HEIGHT (uncapped aspect would
        // give 960px). Frame width = 100% capped at 1000×0.75 = 750px (max-width)
        // — hugs scaled content instead of the 1200px container, centered via
        // mx: auto. happy-dom drops min(100%, Npx) declarations, so the frame is
        // asserted via max-width instead (identical browser behavior).
        // Square 80×80 at (100,100): offsetX = ((1000-80)/2 - 100) × 0.75 = 270 →
        // left 345; offsetY = (600-60)/2 - 75 = 195 → top 270; size 60×60.
        mockUseContainerSize.mockReturnValue({width: 1200, height: 0, ref: vi.fn()});
        const squareTable = makeTable({id: 't-1', shape: 'square', width: 80, height: 80});
        render(
            <EventFloorPreview bookings={[]}
                floorMap={mockFloorMap}
                tables={[squareTable]}
                statusMap={{}} onOpenFloor={vi.fn()}
            />
        );

        const frame = screen.getByRole('img');
        expect(getRuleStyle(frame, 'height')).toBe(`${PREVIEW_MAX_HEIGHT}px`);
        expect(getRuleStyle(frame, 'max-width')).toBe('750px'); // min(100%, 1000 * 0.75)
        // Centered horizontally within the full-width Paper card.
        expect(getRuleStyle(frame, 'margin-left')).toBe('auto');
        expect(getRuleStyle(frame, 'margin-right')).toBe('auto');
        const shape = getShapeForLabel('Table 1');
        expect(getRuleStyle(shape, 'left')).toBe('345px');
        expect(getRuleStyle(shape, 'top')).toBe('270px');
        expect(getRuleStyle(shape, 'width')).toBe('60px');
        expect(getRuleStyle(shape, 'height')).toBe('60px');
    });

    test('attaches the container-size ref to the Paper root', () => {
        const refFn = vi.fn();
        mockUseContainerSize.mockReturnValue({width: 500, height: 0, ref: refFn});
        render(
            <EventFloorPreview bookings={[]}
                floorMap={mockFloorMap}
                tables={[]}
                statusMap={{}} onOpenFloor={vi.fn()}
            />
        );

        // The ResizeObserver ref must observe the Paper root (a div), so the
        // preview frame's scale tracks the card, not any inner element.
        const paper = document.querySelector('.MuiPaper-root');
        expect(paper).toBeInstanceOf(HTMLDivElement);
        expect(refFn).toHaveBeenCalledTimes(1);
        expect(refFn).toHaveBeenCalledWith(paper);
    });

    test('hugs scaled width on portrait floors (canvas 800×1000, container 500)', () => {
        // Canvas 800×1000, container 500 → scale = min(2, 500/800, 600/1000) = 0.6,
        // boxHeight = 1000 × 0.6 = 600 = PREVIEW_MAX_HEIGHT; frameWidth = 800 × 0.6
        // = 480 (max-width) — the portrait canvas scales to hug its own width instead
        // of stretching across the wide card, centered via mx: auto.
        // Square 80×80 at (100,100): offsetX = ((800-80)/2 - 100) × 0.6 = 156 →
        // left 216; offsetY = (600-48)/2 - 60 = 216 → top 276; size 48×48.
        mockUseContainerSize.mockReturnValue({width: 500, height: 0, ref: vi.fn()});
        const squareTable = makeTable({id: 't-1', shape: 'square', width: 80, height: 80});
        render(
            <EventFloorPreview bookings={[]}
                floorMap={{...mockFloorMap, canvasWidth: 800, canvasHeight: 1000}}
                tables={[squareTable]}
                statusMap={{}} onOpenFloor={vi.fn()}
            />
        );

        const frame = screen.getByRole('img');
        expect(getRuleStyle(frame, 'height')).toBe(`${PREVIEW_MAX_HEIGHT}px`);
        expect(getRuleStyle(frame, 'max-width')).toBe('480px'); // min(100%, 800 * 0.6)
        // Centered horizontally within the full-width Paper card.
        expect(getRuleStyle(frame, 'margin-left')).toBe('auto');
        expect(getRuleStyle(frame, 'margin-right')).toBe('auto');
        const shape = getShapeForLabel('Table 1');
        expect(getRuleStyle(shape, 'left')).toBe('216px');
        expect(getRuleStyle(shape, 'top')).toBe('276px');
        expect(getRuleStyle(shape, 'width')).toBe('48px');
        expect(getRuleStyle(shape, 'height')).toBe('48px');
    });

    test('centers the map frame via a full-width flex wrapper', () => {
        render(
            <EventFloorPreview bookings={[]}
                floorMap={mockFloorMap}
                tables={[]}
                statusMap={{}} onOpenFloor={vi.fn()}
            />
        );

        // The frame's direct parent must be the flex wrapper: display flex +
        // justifyContent center centers the capped-width frame in the card
        // unconditionally (independent of the parent Stack's alignItems), and
        // alignSelf stretch + width 100% make the wrapper fill the card width
        // in any Stack context.
        const frame = screen.getByRole('img', {name: /Floor preview/i});
        const wrapper = frame.parentElement;

        if (!wrapper) {
            throw new Error('Floor preview frame wrapper not found');
        }

        expect(getRuleStyle(wrapper, 'justify-content')).toBe('center');
        expect(getRuleStyle(wrapper, 'align-self')).toBe('stretch');
        expect(getRuleStyle(wrapper, 'width')).toBe('100%');
    });

    test('renders legend counts from countFloorStatuses', () => {
        const tables = [
            makeTable({id: 't-1'}),
            makeTable({id: 't-2'}),
            makeTable({id: 't-3'}),
        ];
        render(
            <EventFloorPreview bookings={[]}
                floorMap={mockFloorMap}
                tables={tables}
                statusMap={{'t-1': 'reserved', 't-2': 'occupied'}} onOpenFloor={vi.fn()}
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
            <EventFloorPreview bookings={[]}
                floorMap={mockFloorMap}
                tables={[makeTable({id: 't-1'})]}
                statusMap={{}} onOpenFloor={vi.fn()}
            />
        );

        // scale 0.5 → Math.max(8, 12 * 0.5) = 8px
        const label = screen.getByText('Table 1');
        expect(getRuleStyle(label, 'font-size')).toBe('8px');
    });

    test('never ellipsizes the table label — always renders in full', () => {
        render(
            <EventFloorPreview bookings={[]}
                floorMap={mockFloorMap}
                tables={[makeTable({id: 't-1'})]}
                statusMap={{}} onOpenFloor={vi.fn()}
            />
        );

        // Every table label must show the full letter+number (e.g. "T32") on one
        // line — no ellipsis, no mid-label clipping, even on narrow shapes.
        const label = screen.getByText('Table 1');
        expect(getRuleStyle(label, 'white-space')).toBe('nowrap');
        expect(getRuleStyle(label, 'text-overflow')).not.toBe('ellipsis');
        expect(getRuleStyle(label, 'overflow')).not.toBe('hidden');
    });

    test('skips tables with null positions', () => {
        const tables = [
            makeTable({id: 't-1', label: 'Positioned', positionX: 10, positionY: 10}),
            makeTable({id: 't-2', label: 'No Position', positionX: null, positionY: null}),
            makeTable({id: 't-3', label: 'No Y', positionX: 20, positionY: null}),
        ];
        render(
            <EventFloorPreview bookings={[]}
                floorMap={mockFloorMap}
                tables={tables}
                statusMap={{}} onOpenFloor={vi.fn()}
            />
        );

        expect(screen.getByText('Positioned')).toBeInTheDocument();
        expect(screen.queryByText('No Position')).not.toBeInTheDocument();
        expect(screen.queryByText('No Y')).not.toBeInTheDocument();
    });

    test('skips positioned-but-off-canvas tables and excludes them from legend counts', () => {
        // Canvas 1000×800; t-2 sits at x=2000 (round 64×64 → box [1968,2032]) —
        // fully outside, exactly the invisible ghost the floor page clips.
        const tables = [
            makeTable({id: 't-1', label: 'On Floor'}),
            makeTable({id: 't-2', label: 'Off Map', positionX: 2000, positionY: 100}),
        ];
        render(
            <EventFloorPreview bookings={[]}
                floorMap={mockFloorMap}
                tables={tables}
                statusMap={{}} onOpenFloor={vi.fn()}
            />
        );

        expect(screen.getByText('On Floor')).toBeInTheDocument();
        expect(screen.queryByText('Off Map')).not.toBeInTheDocument();
        // Legend counts only canvas-visible tables: 1 free → a single "1" badge
        expect(screen.getAllByText('1')).toHaveLength(1);
    });

    test('renders the empty notice when every table lacks a position', () => {
        render(
            <EventFloorPreview bookings={[]}
                floorMap={mockFloorMap}
                tables={[makeTable({id: 't-1', positionX: null, positionY: null})]}
                statusMap={{}} onOpenFloor={vi.fn()}
            />
        );

        const frame = screen.getByRole('img');
        expect(within(frame).getByText('No tables on this floor map')).toBeInTheDocument();
        expect(screen.queryByText('Table 1')).not.toBeInTheDocument();
    });

    test('renders the empty notice when tables exist but none intersect the canvas', () => {
        // 16 docs but 0 on-canvas: positioned yet fully off the 1000×800 canvas
        // must show the notice instead of a blank frame.
        const tables = [
            makeTable({id: 't-1', label: 'Off 1', positionX: 5000, positionY: 5000}),
            makeTable({id: 't-2', label: 'Off 2', positionX: -500, positionY: 100}),
        ];
        render(
            <EventFloorPreview bookings={[]}
                floorMap={mockFloorMap}
                tables={tables}
                statusMap={{}} onOpenFloor={vi.fn()}
            />
        );

        const frame = screen.getByRole('img');
        expect(within(frame).getByText('No tables on this floor map')).toBeInTheDocument();
        expect(screen.queryByText('Off 1')).not.toBeInTheDocument();
        expect(screen.queryByText('Off 2')).not.toBeInTheDocument();
    });

    test('renders no table shapes when the container is not measured yet (scale 0)', () => {
        mockUseContainerSize.mockReturnValue({width: 0, height: 0, ref: vi.fn()});
        render(
            <EventFloorPreview bookings={[]}
                floorMap={mockFloorMap}
                tables={[makeTable({id: 't-1'})]}
                statusMap={{}} onOpenFloor={vi.fn()}
            />
        );

        expect(screen.queryByText('Table 1')).not.toBeInTheDocument();
        expect(screen.getByRole('img')).toBeInTheDocument();
    });

    test('renders the empty notice when there are no tables', () => {
        render(
            <EventFloorPreview bookings={[]}
                floorMap={mockFloorMap}
                tables={[]}
                statusMap={{}} onOpenFloor={vi.fn()}
            />
        );

        const frame = screen.getByRole('img');
        expect(within(frame).getByText('No tables on this floor map')).toBeInTheDocument();
        // Legend still renders with zero counts
        expect(screen.getByText('Free')).toBeInTheDocument();
    });

    test('renders the floor map not available notice when floorMap is null', () => {
        render(
            <EventFloorPreview bookings={[]}
                floorMap={null}
                tables={[]}
                statusMap={{}} onOpenFloor={vi.fn()}
            />
        );

        expect(screen.getByText('Floor map not available')).toBeInTheDocument();
        expect(screen.queryByRole('img')).not.toBeInTheDocument();
    });

    test('renders the floor map not available notice for invalid dimensions', () => {
        render(
            <EventFloorPreview bookings={[]}
                floorMap={{...mockFloorMap, canvasWidth: 0, canvasHeight: 0}}
                tables={[makeTable({id: 't-1'})]}
                statusMap={{}} onOpenFloor={vi.fn()}
            />
        );

        expect(screen.getByText('Floor map not available')).toBeInTheDocument();
        expect(screen.queryByRole('img')).not.toBeInTheDocument();
    });

    test('calls onOpenFloor when the Open Floor Map button is clicked', () => {
        const onOpenFloor = vi.fn();
        render(
            <EventFloorPreview bookings={[]}
                floorMap={mockFloorMap}
                tables={[]}
                statusMap={{}} onOpenFloor={onOpenFloor}
            />
        );

        fireEvent.click(screen.getByRole('button', {name: 'Open Floor Map'}));
        expect(onOpenFloor).toHaveBeenCalledTimes(1);
    });

    test('renders a divider under the header with the standard border color', () => {
        render(
            <EventFloorPreview bookings={[]}
                floorMap={mockFloorMap}
                tables={[]}
                statusMap={{}} onOpenFloor={vi.fn()}
            />
        );

        const divider = document.querySelector('hr');
        expect(divider).not.toBeNull();
        expect(divider).toBeInTheDocument();
        expect(getRuleStyle(divider as HTMLElement, 'border-color')).toBe('rgba(255, 255, 255, 0.08)');
    });

    test('styles the Open Floor Map button with the approved gradient', () => {
        render(
            <EventFloorPreview bookings={[]}
                floorMap={mockFloorMap}
                tables={[]}
                statusMap={{}} onOpenFloor={vi.fn()}
            />
        );

        const button = screen.getByRole('button', {name: 'Open Floor Map'});
        const background = getRuleStyle(button, 'background') ?? getRuleStyle(button, 'background-image') ?? '';
        expect(background).toContain('linear-gradient(135deg, #5B8CFF 0%, #7C5CFC 100%)');
    });

    test('renders the Open Floor Map button in the notice state when floorMap is null', () => {
        render(
            <EventFloorPreview bookings={[]}
                floorMap={null}
                tables={[]}
                statusMap={{}} onOpenFloor={vi.fn()}
            />
        );

        expect(screen.getByText('Floor map not available')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Open Floor Map'})).toBeInTheDocument();
    });

    test('keeps walls in the frame with the tables and shows how doors open', () => {
        const base = {rotation: 0, color: '#59647A', locked: false, layer: 0};

        render(
            <EventFloorPreview bookings={[]}
                floorMap={{...mockFloorMap, structureElements: [
                    {...base, id: 'w', type: 'wall', x: 0, y: 0, width: 1000, height: 12},
                    {...base, id: 'd', type: 'door', x: 100, y: 0, width: 48, height: 12, swing: 'down'},
                    {...base, id: 'e', type: 'exit', x: 400, y: 760, width: 72, height: 40},
                ]}}
                tables={[makeTable({id: 't-1'})]}
                statusMap={{}} onOpenFloor={vi.fn()}
            />
        );
        const frame = screen.getByRole('img');

        expect(frame.querySelector<SVGElement>('[data-structure=wall]')?.style).toMatchObject({left: '0px', top: '0px', width: '500px'});
        expect(frame.querySelector('[data-structure=door] path')).toHaveAttribute('d', expect.stringContaining('V60'));
        expect(frame).toHaveTextContent('OUT');
    });

    describe('search', () => {
        const created = {createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z'};
        const guests: GuestProfile[] = [
            {id: 'g1', organizationId: 'org-1', firstName: 'Djina', lastName: 'Golubovic', email: '', phoneNumber: null, notes: '', tags: [], ...created},
        ];
        const bookings: ScheduleReservation[] = [{
            id: 'b1', organizationId: 'org-1', venueId: 'venue-1', bookingType: 'service', serviceDate: '2026-01-01', startsAt: '2026-01-01T18:00:00.000Z',
            status: 'confirmed', guestId: 'g1', tableId: 'five', guestsCount: 2, deposit: 0, depositCurrency: '', notes: '', tag: null, reservedBy: 'user-1',
            createdBy: 'user-1', ...created,
        }];
        const upstairs = {canvasWidth: 1000, canvasHeight: 800, gridStep: 24, backgroundColor: '#222222'};
        const tables = [
            makeTable({id: 'one', label: 'T1'}), makeTable({id: 'five', label: 'T5', positionX: 400}),
            makeTable({id: 'ten', label: 'T10', level: 2}), makeTable({id: 'lost', label: 'T99', positionX: 9000}),
        ];

        function openPreview(knownGuests: GuestProfile[] | undefined = guests) {
            render(<EventFloorPreview floorMap={{...mockFloorMap, secondLevel: upstairs}} tables={tables} statusMap={{five: 'reserved'}}
                bookings={bookings} guests={knownGuests} onOpenFloor={vi.fn()} />);
        }

        function searchFor(query: string) {
            fireEvent.click(screen.getByRole('button', {name: 'Search the floor'}));
            fireEvent.change(screen.getByRole('textbox'), {target: {value: query}});
        }

        test('makes the table of a guest blink and says who has it', () => {
            openPreview();
            searchFor('djina');

            expect(screen.getByTestId('highlight-five')).toBeInTheDocument();
            expect(screen.queryByTestId('highlight-one')).toBeNull();
            expect(screen.getByRole('status')).toHaveTextContent('T5 · Djina Golubovic · Reserved · Floor 1');
        });

        test('shows the other floor when the table is only there', () => {
            openPreview();
            searchFor('t10');

            expect(screen.getByRole('button', {name: 'Floor 2'})).toHaveAttribute('aria-pressed', 'true');
            expect(screen.getByTestId('highlight-ten')).toBeInTheDocument();
            expect(screen.getByRole('status')).toHaveTextContent('T10 · Free · Floor 2');
        });

        test('counts several tables, also those on the other floor', () => {
            openPreview();
            searchFor('t');

            expect(screen.getByRole('status')).toHaveTextContent('3 tables found · 1 on Floor 2');
        });

        test('does not find a table that is not drawn', () => {
            openPreview();
            searchFor('t99');

            expect(screen.getByRole('status')).toHaveTextContent('No table or guest found');
        });

        test('stops blinking and brings the counts back on a click elsewhere', async () => {
            openPreview();
            searchFor('t5');
            expect(screen.queryByText('Occupied')).toBeNull();
            // MUI starts to listen for clicks elsewhere a moment after the first render.
            await waitFor(() => {
                fireEvent.click(document.body);
                expect(screen.queryByTestId('highlight-five')).toBeNull();
            });
            expect(screen.getByText('Occupied')).toBeInTheDocument();
            expect(screen.getByRole('button', {name: 'Search the floor'})).toHaveAttribute('aria-expanded', 'false');
        });

        test('needs no icon where the card is wide enough for the field', () => {
            mockUseContainerSize.mockReturnValue({width: 760, height: 0, ref: vi.fn()});
            openPreview();

            expect(screen.queryByRole('button', {name: 'Search the floor'})).toBeNull();
            fireEvent.change(screen.getByRole('textbox'), {target: {value: 't1'}});
            expect(screen.getByTestId('highlight-one')).toBeInTheDocument();
        });
    });
});
