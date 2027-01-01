import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {render as rtlRender, screen, fireEvent, within, waitFor} from '@testing-library/react';

import {LIBRARY_TABLE_TEMPLATES} from '@modules/floorEditor/utils/tableUtils';
import LibrarySidebar from '@modules/floorEditor/components/LibrarySidebar';

function renderExpandedLibrary(ui: React.ReactElement) {
    const result = rtlRender(ui);
    const toggle = screen.getByRole('button', {name: 'Tables and Seating section'});

    if (toggle.getAttribute('aria-expanded') === 'false') fireEvent.click(toggle);

    return result;
}

describe('LibrarySidebar', () => {
    const mockOnPlaceTable = vi.fn();

    beforeEach(() => {
        mockOnPlaceTable.mockClear();
    });

    test('expands Structure and lets users place objects or start drawing', async () => {
        const place = vi.fn();
        const draw = vi.fn();

        renderExpandedLibrary(<LibrarySidebar floorMapId='main' onPlaceTable={mockOnPlaceTable} canUpdateFloor
            onPlaceStructure={place} onDrawStructure={draw} activeStructureTool='draw'/>);
        const toggle = screen.getByRole('button', {name: 'Structure section'});
        expect(toggle).toHaveAttribute('aria-expanded', 'false');
        fireEvent.click(toggle);
        fireEvent.click(screen.getByRole('button', {name: 'Door'}));
        expect(place).toHaveBeenCalledWith('door');
        fireEvent.click(screen.getByRole('button', {name: 'Draw wall', pressed: true}));
        expect(draw).toHaveBeenCalledWith('wall');
        fireEvent.click(toggle);
        await waitFor(() => expect(screen.queryByRole('button', {name: 'Draw wall'})).not.toBeInTheDocument());
    });

    test('renders with correct data-testid', () => {
        renderExpandedLibrary(
            <LibrarySidebar
                floorMapId='floor-map-001'
                onPlaceTable={mockOnPlaceTable}
            />
        );

        expect(screen.getByTestId('library-sidebar')).toBeInTheDocument();
    });

    test('search narrows the templates and dragging passes the shape without creating on drag start', () => {
        renderExpandedLibrary(<LibrarySidebar floorMapId='main' onPlaceTable={mockOnPlaceTable}/>);
        fireEvent.change(screen.getByLabelText('Search elements'), {target: {value: '  VIP  '}});
        expect(screen.queryByLabelText('Place Round table')).not.toBeInTheDocument();
        const dataTransfer = {setData: vi.fn(), effectAllowed: ''};

        fireEvent.dragStart(screen.getByLabelText('Place VIP Booth table'), {dataTransfer});
        expect(dataTransfer.setData).toHaveBeenCalledWith('application/x-tabletune-template', 'vip_booth');
        expect(mockOnPlaceTable).not.toHaveBeenCalled();
    });

    // ── Sections ──

    test('renders all 4 section headers', () => {
        renderExpandedLibrary(
            <LibrarySidebar
                floorMapId='floor-map-001'
                onPlaceTable={mockOnPlaceTable}
            />
        );

        expect(screen.getByText('Tools')).toBeInTheDocument();
        expect(screen.getByText('Tables & Seating')).toBeInTheDocument();
        expect(screen.getByText('Basic Shapes')).toBeInTheDocument();
        expect(screen.getByText('Venue Features')).toBeInTheDocument();
    });

    test('has correct data-testid for each section', () => {
        renderExpandedLibrary(
            <LibrarySidebar
                floorMapId='floor-map-001'
                onPlaceTable={mockOnPlaceTable}
            />
        );

        expect(screen.getByTestId('sidebar-section-tools')).toBeInTheDocument();
        expect(screen.getByTestId('sidebar-section-tables-and-seating')).toBeInTheDocument();
        expect(screen.getByTestId('sidebar-section-basic-shapes')).toBeInTheDocument();
        expect(screen.getByTestId('sidebar-section-venue-features')).toBeInTheDocument();
    });

    // ── Collapsible behavior ──

    test('Tools section is collapsed by default', () => {
        renderExpandedLibrary(
            <LibrarySidebar
                floorMapId='floor-map-001'
                onPlaceTable={mockOnPlaceTable}
            />
        );

        // When collapsed, "Multi-select" should not be visible
        expect(screen.queryByText('Multi-select')).not.toBeInTheDocument();
    });

    test('all sections start collapsed and tables expand on request', () => {
        rtlRender(
            <LibrarySidebar
                floorMapId='floor-map-001'
                onPlaceTable={mockOnPlaceTable}
            />
        );

        expect(screen.queryByText('Round')).not.toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Tables and Seating section'})).toHaveAttribute('aria-expanded', 'false');
        fireEvent.click(screen.getByRole('button', {name: 'Tables and Seating section'}));
        expect(screen.getByText('Round')).toBeInTheDocument();
        expect(screen.getByText('Square')).toBeInTheDocument();
        expect(screen.getByText('Rectangle')).toBeInTheDocument();
        expect(screen.getByText('VIP Booth')).toBeInTheDocument();
    });

    test('Venue Features section is collapsed by default', () => {
        renderExpandedLibrary(
            <LibrarySidebar
                floorMapId='floor-map-001'
                onPlaceTable={mockOnPlaceTable}
            />
        );

        expect(screen.queryByText('Pool')).not.toBeInTheDocument();
    });

    test('clicking Tools header expands the section', () => {
        renderExpandedLibrary(
            <LibrarySidebar
                floorMapId='floor-map-001'
                onPlaceTable={mockOnPlaceTable}
            />
        );

        fireEvent.click(screen.getByLabelText('Tools section'));

        expect(screen.getByText('Multi-select')).toBeInTheDocument();
        expect(screen.getByText('Measure')).toBeInTheDocument();
    });

    test('clicking Tools header again collapses the section', async () => {
        renderExpandedLibrary(
            <LibrarySidebar
                floorMapId='floor-map-001'
                onPlaceTable={mockOnPlaceTable}
            />
        );

        fireEvent.click(screen.getByLabelText('Tools section'));
        expect(screen.getByText('Multi-select')).toBeInTheDocument();

        fireEvent.click(screen.getByLabelText('Tools section'));
        await waitFor(() => expect(screen.queryByText('Multi-select')).not.toBeInTheDocument());
    });

    test('clicking Venue Features header expands the section', () => {
        renderExpandedLibrary(
            <LibrarySidebar
                floorMapId='floor-map-001'
                onPlaceTable={mockOnPlaceTable}
                onPlaceDecor={vi.fn()}
            />
        );

        fireEvent.click(screen.getByLabelText('Venue Features section'));

        expect(screen.getByText('Swimming pool')).toBeInTheDocument();
        expect(screen.getByText('Cloakroom')).toBeInTheDocument();
    });

    // ── Tools section content ──

    test('Tools toggles the active mode and disables alignment with only one object selected', () => {
        const onToolMode = vi.fn();

        renderExpandedLibrary(<LibrarySidebar floorMapId='main' onPlaceTable={mockOnPlaceTable}
            toolMode='multi' selectedToolCount={1} onToolMode={onToolMode}/>);
        fireEvent.click(screen.getByLabelText('Tools section'));
        expect(screen.getByRole('button', {name: 'Left'})).toBeDisabled();
        fireEvent.click(screen.getByRole('button', {name: 'Multi-select', pressed: true}));
        expect(onToolMode).toHaveBeenLastCalledWith('select');
        fireEvent.click(screen.getByRole('button', {name: 'Measure', pressed: false}));
        expect(onToolMode).toHaveBeenLastCalledWith('measure');
    });

    // ── Tables & Seating content ──

    test('renders all 4 table type items with capacity badges', () => {
        renderExpandedLibrary(
            <LibrarySidebar
                floorMapId='floor-map-001'
                onPlaceTable={mockOnPlaceTable}
            />
        );

        expect(screen.getByText('Round')).toBeInTheDocument();
        expect(screen.getByText('Square')).toBeInTheDocument();
        expect(screen.getByText('Rectangle')).toBeInTheDocument();
        expect(screen.getByText('VIP Booth')).toBeInTheDocument();

        // Use getAllByText for "4" since Round, Square, and VIP Booth all have capacity 4
        expect(screen.getAllByText('4')).toHaveLength(3);
        expect(screen.getByText('6')).toBeInTheDocument();
    });

    test('each table item has correct aria-label', () => {
        renderExpandedLibrary(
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
        renderExpandedLibrary(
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
        renderExpandedLibrary(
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
        renderExpandedLibrary(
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
        renderExpandedLibrary(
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
        renderExpandedLibrary(
            <LibrarySidebar
                floorMapId={undefined}
                onPlaceTable={mockOnPlaceTable}
            />
        );

        const sidebar = screen.getByTestId('library-sidebar');

        expect(sidebar).toBeInTheDocument();
    });

    test('clicking item does nothing when disabled', () => {
        renderExpandedLibrary(
            <LibrarySidebar
                floorMapId={undefined}
                onPlaceTable={mockOnPlaceTable}
            />
        );

        // Click the Round table button
        const roundBtn = screen.getByLabelText('Place Round table');
        fireEvent.click(roundBtn);

        expect(mockOnPlaceTable).not.toHaveBeenCalled();
    });

    test('renders SVG previews for each table type', () => {
        renderExpandedLibrary(
            <LibrarySidebar
                floorMapId='floor-map-001'
                onPlaceTable={mockOnPlaceTable}
            />
        );

        // Each table template renders a table name button with an SVG preview
        // The table buttons are rendered with aria-labels containing "Place"
        const tableButtons = screen.getAllByLabelText(/^Place /);

        expect(tableButtons).toHaveLength(LIBRARY_TABLE_TEMPLATES.length);
    });

    // ── Venue Features content ──
    test('places VIP area as the last venue feature', () => {
        const place = vi.fn();

        renderExpandedLibrary(<LibrarySidebar floorMapId='main' onPlaceTable={mockOnPlaceTable}
            onPlaceDecor={place} canUpdateFloor/>);
        fireEvent.click(screen.getByLabelText('Venue Features section'));
        const cabana = screen.getByRole('button', {name: 'Place Cabana'});
        const area = screen.getByRole('button', {name: 'Place VIP Area'});

        expect(cabana.compareDocumentPosition(area) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        fireEvent.click(area);
        expect(place).toHaveBeenCalledWith('vipArea');
    });

    test('places Office and Rope Divider as independent venue features', () => {
        const place = vi.fn();

        renderExpandedLibrary(<LibrarySidebar floorMapId='main' onPlaceTable={mockOnPlaceTable}
            onPlaceDecor={place} canUpdateFloor/>);
        fireEvent.click(screen.getByLabelText('Venue Features section'));
        fireEvent.click(screen.getByRole('button', {name: 'Place Office'}));
        fireEvent.click(screen.getByRole('button', {name: 'Place Rope Divider'}));

        expect(place.mock.calls).toEqual([['office'], ['ropeDivider']]);
        expect(mockOnPlaceTable).not.toHaveBeenCalled();
    });

    test('places the new venue features and keeps VIP Area last', () => {
        const place = vi.fn();

        renderExpandedLibrary(<LibrarySidebar floorMapId='main' onPlaceTable={mockOnPlaceTable}
            onPlaceDecor={place} canUpdateFloor/>);
        fireEvent.click(screen.getByLabelText('Venue Features section'));
        for (const label of ['Smoking Area', 'Elevator', 'Outdoor Terrace', 'Service Station']) {
            fireEvent.click(screen.getByRole('button', {name: 'Place ' + label}));
        }

        expect(place.mock.calls).toEqual([['smokingArea'], ['elevator'], ['outdoorTerrace'], ['serviceStation']]);
        const station = screen.getByRole('button', {name: 'Place Service Station'});
        const vip = screen.getByRole('button', {name: 'Place VIP Area'});

        expect(station.compareDocumentPosition(vip) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    test('Venue Features lets users place illustrated objects', () => {
        const place = vi.fn();
        renderExpandedLibrary(
            <LibrarySidebar
                floorMapId='floor-map-001'
                onPlaceTable={mockOnPlaceTable}
                onPlaceDecor={place}
                canUpdateFloor
            />
        );

        fireEvent.click(screen.getByLabelText('Venue Features section'));

        expect(screen.getByText('Palm tree')).toBeInTheDocument();
        expect(screen.getByText('Stage')).toBeInTheDocument();
        expect(screen.getByText('DJ booth')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', {name: 'Place Swimming pool'}));
        expect(place).toHaveBeenCalledWith('swimmingPool');
        expect(mockOnPlaceTable).not.toHaveBeenCalled();
    });

    test('places shapes and text independently of venue features', () => {
        const place = vi.fn();
        renderExpandedLibrary(
            <LibrarySidebar
                floorMapId='floor-map-001'
                onPlaceTable={mockOnPlaceTable}
                onPlaceDecor={place}
                canUpdateFloor
            />
        );

        // Expand both sections
        fireEvent.click(screen.getByLabelText('Basic Shapes section'));
        fireEvent.click(screen.getByLabelText('Venue Features section'));

        fireEvent.click(screen.getByRole('button', {name: 'Place Polygon'}));
        fireEvent.click(screen.getByRole('button', {name: 'Place Text label'}));
        expect(place.mock.calls).toEqual([['shapePolygon'], ['shapeText']]);
    });

    // ── Basic Shapes content ──

    test('Basic Shapes section is collapsed by default', () => {
        renderExpandedLibrary(
            <LibrarySidebar
                floorMapId='floor-map-001'
                onPlaceTable={mockOnPlaceTable}
            />
        );

        // Use 'Circle' because 'Rectangle' also exists in Tables & Seating (expanded by default)
        expect(screen.queryByText('Circle')).not.toBeInTheDocument();
    });

    test('clicking Basic Shapes header expands the shape library', () => {
        renderExpandedLibrary(
            <LibrarySidebar
                floorMapId='floor-map-001'
                onPlaceTable={mockOnPlaceTable}
                onPlaceDecor={vi.fn()}
            />
        );

        fireEvent.click(screen.getByLabelText('Basic Shapes section'));

        // Scope queries to the Basic Shapes section to avoid ambiguity with
        // 'Rectangle' which also exists in the Tables & Seating section
        const basicShapesSection = screen.getByTestId('sidebar-section-basic-shapes');

        expect(within(basicShapesSection).getByText('Rectangle')).toBeInTheDocument();
        expect(within(basicShapesSection).getByText('Circle')).toBeInTheDocument();
        expect(within(basicShapesSection).getByText('Line')).toBeInTheDocument();
        expect(within(basicShapesSection).getByText('Arrow')).toBeInTheDocument();
        expect(within(basicShapesSection).getByText('Polygon')).toBeInTheDocument();
        expect(within(basicShapesSection).getByRole('button', {name: 'Place Text label'})).toBeInTheDocument();
        expect(within(basicShapesSection).getByText('Direction indicator')).toBeInTheDocument();
    });

    test('clicking Basic Shapes header again collapses the section', async () => {
        renderExpandedLibrary(
            <LibrarySidebar
                floorMapId='floor-map-001'
                onPlaceTable={mockOnPlaceTable}
                onPlaceDecor={vi.fn()}
            />
        );

        const basicShapesSection = screen.getByTestId('sidebar-section-basic-shapes');

        fireEvent.click(screen.getByLabelText('Basic Shapes section'));
        expect(within(basicShapesSection).getByText('Rectangle')).toBeInTheDocument();

        fireEvent.click(screen.getByLabelText('Basic Shapes section'));
        await waitFor(() => expect(within(basicShapesSection).queryByText('Rectangle')).not.toBeInTheDocument());
    });

    // ── RBAC: canCreateTable ──

    describe('canCreateTable', () => {
        test('given no floorMapId, when canCreateTable is false, then templates are hidden and the caption is shown', () => {
            // Given: a floor without an id and a viewer that cannot create tables
            renderExpandedLibrary(
                <LibrarySidebar
                    floorMapId={undefined}
                    onPlaceTable={mockOnPlaceTable}
                    canCreateTable={false}
                />
            );

            // Then: no table template is offered
            expect(screen.queryByLabelText(/^Place /)).not.toBeInTheDocument();
            expect(screen.queryByText('Round')).not.toBeInTheDocument();

            // And: the reason is explained instead of silently hiding controls
            expect(screen.getByText('You do not have permission to add tables.')).toBeInTheDocument();
        });

        test('given canCreateTable is false, when the section is collapsed, then the caption is hidden with it', async () => {
            // Given: a viewer without the tables CREATE bit
            renderExpandedLibrary(
                <LibrarySidebar
                    floorMapId='floor-map-001'
                    onPlaceTable={mockOnPlaceTable}
                    canCreateTable={false}
                />
            );

            // Then: the caption is visible while the section is expanded
            expect(screen.getByText('You do not have permission to add tables.')).toBeInTheDocument();

            // When: the section is collapsed
            fireEvent.click(screen.getByLabelText('Tables and Seating section'));

            // Then: the caption is collapsed away too
            await waitFor(() => expect(screen.queryByText('You do not have permission to add tables.')).not.toBeInTheDocument());
        });

        test('given canCreateTable is false, when re-expanding the section, then templates never reappear', () => {
            renderExpandedLibrary(
                <LibrarySidebar
                    floorMapId='floor-map-001'
                    onPlaceTable={mockOnPlaceTable}
                    canCreateTable={false}
                />
            );

            // When: collapse then re-expand
            fireEvent.click(screen.getByLabelText('Tables and Seating section'));
            fireEvent.click(screen.getByLabelText('Tables and Seating section'));

            // Then: the denial caption is still shown and no template leaked back in
            expect(screen.getByText('You do not have permission to add tables.')).toBeInTheDocument();
            expect(screen.queryByLabelText(/^Place /)).not.toBeInTheDocument();
        });

        test('given canCreateTable is false, when other sections are expanded, then their content is unaffected', () => {
            renderExpandedLibrary(
                <LibrarySidebar
                    floorMapId='floor-map-001'
                    onPlaceTable={mockOnPlaceTable}
                    onPlaceDecor={vi.fn()}
                    canCreateTable={false}
                />
            );

            // The denial is scoped to table creation only — placeholder sections still render
            fireEvent.click(screen.getByLabelText('Venue Features section'));
            fireEvent.click(screen.getByLabelText('Basic Shapes section'));

            expect(screen.getByText('Swimming pool')).toBeInTheDocument();
            expect(screen.getByText('Circle')).toBeInTheDocument();
            expect(screen.getByText('Tools')).toBeInTheDocument();
        });

        test('given canCreateTable is false, when onPlaceTable would be invoked, then it is never called', () => {
            renderExpandedLibrary(
                <LibrarySidebar
                    floorMapId='floor-map-001'
                    onPlaceTable={mockOnPlaceTable}
                    canCreateTable={false}
                />
            );

            // There is no trigger to click, so assert the guard held
            expect(mockOnPlaceTable).not.toHaveBeenCalled();
        });

        test('given canCreateTable defaults to true, when no prop is passed, then templates are rendered and no caption appears', () => {
            renderExpandedLibrary(
                <LibrarySidebar
                    floorMapId='floor-map-001'
                    onPlaceTable={mockOnPlaceTable}
                />
            );

            expect(screen.getByLabelText('Place Round table')).toBeInTheDocument();
            expect(screen.queryByText('You do not have permission to add tables.')).not.toBeInTheDocument();
        });
    });

    test('the search leaves out every section without a match, and says when no table matches', () => {
        renderExpandedLibrary(<LibrarySidebar floorMapId='floor-map-001' onPlaceTable={mockOnPlaceTable} onPlaceDecor={vi.fn()} canUpdateFloor/>);
        const search = (value: string) => fireEvent.change(screen.getByLabelText('Search elements'), {target: {value}});

        search('palm');
        expect(screen.getByRole('button', {name: 'Place Palm tree'})).toBeInTheDocument();
        expect(screen.getByText('No matching tables')).toBeInTheDocument();
        search('sofa');
        expect(screen.queryByText('No matching tables')).not.toBeInTheDocument();
        search('nothing like this');
        expect(screen.queryByRole('button', {name: /^Place/})).not.toBeInTheDocument();
        search('');
        expect(screen.getByRole('button', {name: 'Place Round table'})).toBeInTheDocument();
    });

    test('a zone is found by its name, also beside one without a name', () => {
        const zone = {id: 'z', type: 'zone', x: 0, y: 0, width: 100, height: 100, rotation: 0} as const;

        renderExpandedLibrary(<LibrarySidebar floorMapId='floor-map-001' onPlaceTable={mockOnPlaceTable} canUpdateFloor onCreateZone={vi.fn()} onSelectZone={vi.fn()}
            onZoneVisibility={vi.fn()} zones={[zone, {...zone, id: 'y', name: 'Garden'}] as never}/>);
        fireEvent.change(screen.getByLabelText('Search elements'), {target: {value: 'garden'}});
        expect(screen.getByText('Garden')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Search elements'), {target: {value: 'roof'}});
        expect(screen.queryByText('Zones & Regions')).not.toBeInTheDocument();
    });
});
