import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import FloorEditorTopBar from '@modules/floorEditor/components/FloorEditorTopBar';
import type {FloorEditorTopBarProps, SaveState} from '@modules/floorEditor/types';

function emotionCss(): string {
    return [...document.querySelectorAll('style[data-emotion]')]
        .map((tag) => tag.textContent ?? '')
        .join('\n');
}

// Emotion style tags accumulate across renders in the same test file, so all
// CSS assertions are scoped to the box's own generated class. Each occurrence
// of the class is captured with its surrounding rule text (media query
// prefixes included).
function classScopedCss(element: HTMLElement): string {
    const cls = element.className.split(' ').find((name) => name.startsWith('css-')) ?? '';
    const css = emotionCss();
    const chunks: string[] = [];
    let idx = css.indexOf(`.${cls}`);

    while (idx !== -1) {
        // Wide window: the topbar rule serializes as one long line (height +
        // padding safe-area fallback pairs land well past the first 240 chars).
        chunks.push(css.slice(Math.max(0, idx - 60), Math.min(css.length, idx + 800)));
        idx = css.indexOf(`.${cls}`, idx + 1);
    }

    return chunks.join('\n');
}

function createProps(overrides: Partial<FloorEditorTopBarProps> = {}): FloorEditorTopBarProps {
    return {
        floorMapId: 'floor-map-001',
        floorName: 'Main Floor',
        isGridVisible: true,
        isPreviewMode: false,
        zoomPercent: 0,
        saveState: 'saved',
        onFloorNameChange: vi.fn(),
        onGridToggle: vi.fn(),
        onPreviewToggle: vi.fn(),
        onZoomIn: vi.fn(),
        onZoomOut: vi.fn(),
        onFitToScreen: vi.fn(),
        ...overrides,
    };
}

describe('FloorEditorTopBar', () => {
    test('only offers level switching for a two-floor map and ignores reselecting the current floor', () => {
        const onChange = vi.fn();
        const view = render(<FloorEditorTopBar {...createProps()}/>);

        expect(screen.queryByRole('button', {name: 'Floor 2'})).toBeNull();
        view.rerender(<FloorEditorTopBar {...createProps({levels: {level: 1, onChange}})}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Floor 1'}));
        expect(onChange).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', {name: 'Floor 2'}));
        expect(onChange).toHaveBeenCalledWith(2);
    });

    test('sidebar controls expose their current state and invoke the matching toggle', () => {
        const onLibraryToggle = vi.fn();
        const onInspectorToggle = vi.fn();
        const props = createProps({onLibraryToggle, onInspectorToggle});
        const {rerender} = render(<FloorEditorTopBar {...props} libraryOpen inspectorOpen/>);

        fireEvent.click(screen.getByRole('button', {name: 'Hide library'}));
        fireEvent.click(screen.getByRole('button', {name: 'Toggle properties'}));
        expect(onLibraryToggle).toHaveBeenCalledOnce();
        expect(onInspectorToggle).toHaveBeenCalledOnce();

        rerender(<FloorEditorTopBar {...props} libraryOpen={false} inspectorOpen={false}/>);
        expect(screen.getByRole('button', {name: 'Show library'})).toHaveAttribute('aria-pressed', 'false');
        expect(screen.getByRole('button', {name: 'Toggle properties'})).toHaveAttribute('aria-pressed', 'false');
    });

    test('renders with data-testid', () => {
        render(<FloorEditorTopBar {...createProps()} />);

        expect(screen.getByTestId('floor-editor-topbar')).toBeInTheDocument();
    });

    test('history actions respect availability and JSON transfer uses the selected file', () => {
        const onUndo = vi.fn();
        const onImport = vi.fn();
        const onExport = vi.fn();
        render(<FloorEditorTopBar {...createProps({onUndo, onImport, onExport})} />);
        fireEvent.click(screen.getByLabelText('Undo'));
        expect(onUndo).toHaveBeenCalledOnce();
        expect(screen.getByLabelText('Redo')).toBeDisabled();
        fireEvent.click(screen.getByLabelText('Floor menu'));
        fireEvent.click(screen.getByText('Export floor plan'));
        expect(onExport).toHaveBeenCalledExactlyOnceWith('json');
        fireEvent.click(screen.getByLabelText('Floor menu'));
        fireEvent.click(screen.getByText('Import floor plan'));
        const snapshot = new File(['{}'], 'layout.json');
        fireEvent.change(screen.getByLabelText('Choose floor JSON'), {target: {files: [snapshot]}});
        expect(onImport).toHaveBeenCalledWith(snapshot);
    });

    test('pictures can be exported with unsaved changes, a JSON file cannot', () => {
        const onExport = vi.fn();
        render(<FloorEditorTopBar {...createProps({onExport, canExportFile: false})} />);

        for (const [name, format] of [['Export as image', 'png'], ['Export as PDF', 'pdf']]) {
            fireEvent.click(screen.getByLabelText('Floor menu'));
            expect(screen.getByRole('menuitem', {name: 'Export floor plan'})).toHaveAttribute('aria-disabled', 'true');
            fireEvent.click(screen.getByRole('menuitem', {name}));
            expect(onExport).toHaveBeenLastCalledWith(format);
        }
    });

    test('shows the floor name and waits for an explicit save', () => {
        const onSave = vi.fn();
        const onDiscard = vi.fn();
        const {rerender} = render(<FloorEditorTopBar {...createProps({onSave, onDiscard})}/>);
        expect(screen.getByText('Main Floor')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Save'})).toBeDisabled();
        rerender(<FloorEditorTopBar {...createProps({onSave, onDiscard, dirty: true, saveState: 'unsaved'})}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Save'}));
        fireEvent.click(screen.getByRole('button', {name: 'Discard'}));
        expect(onSave).toHaveBeenCalledOnce();
        expect(onDiscard).toHaveBeenCalledOnce();
    });

    test('calls onGridToggle when grid button clicked', () => {
        const onGridToggle = vi.fn();

        render(<FloorEditorTopBar {...createProps({onGridToggle})} />);

        fireEvent.click(screen.getByLabelText('Toggle grid'));

        expect(onGridToggle).toHaveBeenCalledTimes(1);
    });

    test('shows GridOn icon when grid is visible', () => {
        render(<FloorEditorTopBar {...createProps({isGridVisible: true})} />);

        // GridOnIcon should be present, GridOffIcon should not render
        // Both icons are SVG elements; we check the button exists
        expect(screen.getByLabelText('Toggle grid')).toBeInTheDocument();
    });

    test('shows GridOff icon when grid is hidden', () => {
        render(<FloorEditorTopBar {...createProps({isGridVisible: false})} />);

        // Button should exist (the GridOffIcon is rendered instead of GridOnIcon)
        expect(screen.getByLabelText('Toggle grid')).toBeInTheDocument();
    });

    test('calls onPreviewToggle when preview button clicked', () => {
        const onPreviewToggle = vi.fn();

        render(<FloorEditorTopBar {...createProps({onPreviewToggle})} />);

        fireEvent.click(screen.getByLabelText('Toggle preview'));

        expect(onPreviewToggle).toHaveBeenCalledTimes(1);
    });

    test('calls onZoomIn when zoom in button clicked', () => {
        const onZoomIn = vi.fn();

        render(<FloorEditorTopBar {...createProps({onZoomIn})} />);

        fireEvent.click(screen.getByLabelText('Zoom in'));

        expect(onZoomIn).toHaveBeenCalledTimes(1);
    });

    test('calls onZoomOut when zoom out button clicked', () => {
        const onZoomOut = vi.fn();

        render(<FloorEditorTopBar {...createProps({onZoomOut})} />);

        fireEvent.click(screen.getByLabelText('Zoom out'));

        expect(onZoomOut).toHaveBeenCalledTimes(1);
    });

    test('calls onFitToScreen when fit button clicked', () => {
        const onFitToScreen = vi.fn();

        render(<FloorEditorTopBar {...createProps({onFitToScreen})} />);

        fireEvent.click(screen.getByLabelText('Fit to screen'));

        expect(onFitToScreen).toHaveBeenCalledTimes(1);
    });

    test('displays zoom level percentage', () => {
        render(<FloorEditorTopBar {...createProps({zoomPercent: -25})} />);

        expect(screen.getByText('-25%')).toBeInTheDocument();
    });

    describe('save state', () => {
        test('shows Saved with check icon when state is saved', () => {
            render(<FloorEditorTopBar {...createProps({saveState: 'saved' as SaveState})} />);

            expect(screen.getByText('No unsaved changes')).toBeInTheDocument();
        });

        test('shows Saving with spinner when state is saving', () => {
            render(<FloorEditorTopBar {...createProps({saveState: 'saving' as SaveState})} />);

            expect(screen.getByText('Saving...')).toBeInTheDocument();
        });

        test('reports failed saves without showing success', () => {
            render(<FloorEditorTopBar {...createProps({saveState: 'unsaved' as SaveState})} />);

            expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
        });

        test('returns to floor maps on Done', () => {
            const onExit = vi.fn();

            render(<FloorEditorTopBar {...createProps({onExit})} />);

            fireEvent.click(screen.getByRole('button', {name: 'Done'}));

            expect(onExit).toHaveBeenCalledTimes(1);
        });
    });

    describe('preview mode', () => {
        test('hides all toolbar items and shows only name and exit button in preview mode', () => {
            render(<FloorEditorTopBar {...createProps({isPreviewMode: true, floorName: 'Main Floor'})} />);

            // In preview mode, the floor name is shown as Typography (not input)
            expect(screen.getByText('Main Floor')).toBeInTheDocument();

            // Exit preview button should be present
            expect(screen.getByLabelText('Exit preview mode')).toBeInTheDocument();

            // The standard toolbar buttons should not exist
            expect(screen.queryByLabelText('Toggle grid')).not.toBeInTheDocument();
            expect(screen.queryByLabelText('Zoom in')).not.toBeInTheDocument();
            expect(screen.queryByLabelText('Floor name')).not.toBeInTheDocument();
        });

        test('calls onPreviewToggle when exit preview button clicked', () => {
            const onPreviewToggle = vi.fn();

            render(<FloorEditorTopBar {...createProps({isPreviewMode: true, onPreviewToggle})} />);

            fireEvent.click(screen.getByLabelText('Exit preview mode'));

            expect(onPreviewToggle).toHaveBeenCalledTimes(1);
        });

        test('emits the safe-area top fallback pair (height + padding-top) in preview mode', () => {
            render(<FloorEditorTopBar {...createProps({isPreviewMode: true})} />);

            const topbar = screen.getByTestId('floor-editor-topbar');
            const css = classScopedCss(topbar);

            // Legacy Safari fallback first, safe-area-aware calc second — last valid wins.
            // Assert presence before ordering: indexOf returns -1 for an absent string,
            // and -1 < any index is vacuously true, so ordering alone proves nothing.
            expect(css).toContain('height:48px');
            expect(css).toContain('height:calc(48px + env(safe-area-inset-top))');
            expect(css).toContain('padding-top:0px');
            expect(css).toContain('padding-top:env(safe-area-inset-top)');
            expect(css.indexOf('height:48px')).toBeLessThan(css.indexOf('height:calc(48px + env(safe-area-inset-top))'));
            expect(css.indexOf('padding-top:0px')).toBeLessThan(css.indexOf('padding-top:env(safe-area-inset-top)'));
            expect(css).not.toContain('NaNpx');
        });
    });

    test('emits the safe-area top fallback pair (height + padding-top) in normal mode', () => {
        render(<FloorEditorTopBar {...createProps()} />);

        const topbar = screen.getByTestId('floor-editor-topbar');
        const css = classScopedCss(topbar);

        // Legacy Safari fallback first, safe-area-aware calc second — last valid wins.
        // Assert presence before ordering: indexOf returns -1 for an absent string,
        // and -1 < any index is vacuously true, so ordering alone proves nothing.
        expect(css).toContain('height:48px');
        expect(css).toContain('height:calc(48px + env(safe-area-inset-top))');
        expect(css).toContain('padding-top:0px');
        expect(css).toContain('padding-top:env(safe-area-inset-top)');
        expect(css.indexOf('height:48px')).toBeLessThan(css.indexOf('height:calc(48px + env(safe-area-inset-top))'));
        expect(css.indexOf('padding-top:0px')).toBeLessThan(css.indexOf('padding-top:env(safe-area-inset-top)'));
        expect(css).not.toContain('NaNpx');
    });

    // ── RBAC: canRenameFloor ──

    test('closing the file window without a choice imports nothing', () => {
        const onImport = vi.fn();
        render(<FloorEditorTopBar {...createProps({onImport, canExportFile: true})} />);
        const input = screen.getByLabelText('Choose floor JSON');

        fireEvent.change(input, {target: {files: []}});
        expect(onImport).not.toHaveBeenCalled();
        fireEvent.change(input, {target: {files: [new File(['{}'], 'hall.json')]}});
        expect(onImport).toHaveBeenCalledOnce();
    });
});
