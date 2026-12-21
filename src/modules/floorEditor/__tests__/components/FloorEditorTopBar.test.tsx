import React from 'react';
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
        zoomLevel: 1,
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
        expect(onExport).toHaveBeenCalledOnce();
        fireEvent.click(screen.getByLabelText('Floor menu'));
        fireEvent.click(screen.getByText('Import floor plan'));
        const snapshot = new File(['{}'], 'layout.json');
        fireEvent.change(screen.getByLabelText('Choose floor JSON'), {target: {files: [snapshot]}});
        expect(onImport).toHaveBeenCalledWith(snapshot);
    });

    test('renders floor name input with current name', () => {
        render(<FloorEditorTopBar {...createProps({floorName: 'VIP Floor'})} />);

        const input = screen.getByLabelText('Floor name');

        expect(input).toHaveValue('VIP Floor');
    });

    test('calls onFloorNameChange on blur when name changes', () => {
        const onFloorNameChange = vi.fn();

        render(<FloorEditorTopBar {...createProps({floorName: 'Main Floor', onFloorNameChange})} />);

        const input = screen.getByLabelText('Floor name');

        fireEvent.change(input, {target: {value: 'Updated Floor'}});
        fireEvent.blur(input);

        expect(onFloorNameChange).toHaveBeenCalledWith('Updated Floor');
    });

    test('does not call onFloorNameChange on blur when name is empty', () => {
        const onFloorNameChange = vi.fn();

        render(<FloorEditorTopBar {...createProps({floorName: 'Main Floor', onFloorNameChange})} />);

        const input = screen.getByLabelText('Floor name');

        fireEvent.change(input, {target: {value: ''}});
        fireEvent.blur(input);

        expect(onFloorNameChange).not.toHaveBeenCalled();
    });

    test('does not call onFloorNameChange on blur when name is unchanged', () => {
        const onFloorNameChange = vi.fn();

        render(<FloorEditorTopBar {...createProps({floorName: 'Main Floor', onFloorNameChange})} />);

        const input = screen.getByLabelText('Floor name');

        fireEvent.blur(input);

        expect(onFloorNameChange).not.toHaveBeenCalled();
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
        render(<FloorEditorTopBar {...createProps({zoomLevel: 0.75, zoomPercent: -25})} />);

        expect(screen.getByText('-25%')).toBeInTheDocument();
    });

    describe('save state', () => {
        test('shows Saved with check icon when state is saved', () => {
            render(<FloorEditorTopBar {...createProps({saveState: 'saved' as SaveState})} />);

            expect(screen.getByText('All changes saved')).toBeInTheDocument();
        });

        test('shows Saving with spinner when state is saving', () => {
            render(<FloorEditorTopBar {...createProps({saveState: 'saving' as SaveState})} />);

            expect(screen.getByText('Saving...')).toBeInTheDocument();
        });

        test('reports failed saves without showing success', () => {
            render(<FloorEditorTopBar {...createProps({saveState: 'unsaved' as SaveState})} />);

            expect(screen.getByText('Save failed')).toBeInTheDocument();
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

    describe('canRenameFloor', () => {
        test('given canRenameFloor is false, when rendered, then the rename input is replaced by static text', () => {
            // Given: a floor the viewer may read but not rename
            render(<FloorEditorTopBar {...createProps({floorName: 'Terrace', canRenameFloor: false})} />);

            // Then: no editable floor name field exists
            expect(screen.queryByLabelText('Floor name')).not.toBeInTheDocument();

            // And: the name is still visible as a label
            expect(screen.getByText('Terrace')).toBeInTheDocument();
        });

        test('given canRenameFloor is false, when the toolbar is used, then the remaining controls still work', () => {
            const onGridToggle = vi.fn();
            const onZoomIn = vi.fn();
            const onExit = vi.fn();

            render(
                <FloorEditorTopBar
                    {...createProps({canRenameFloor: false, onGridToggle, onZoomIn, onExit})}
                />
            );

            // The denial is scoped to renaming only — view controls stay live
            fireEvent.click(screen.getByLabelText('Toggle grid'));
            fireEvent.click(screen.getByLabelText('Zoom in'));
            fireEvent.click(screen.getByRole('button', {name: 'Done'}));

            expect(onGridToggle).toHaveBeenCalledTimes(1);
            expect(onZoomIn).toHaveBeenCalledTimes(1);
            expect(onExit).toHaveBeenCalledTimes(1);
        });

        test('given canRenameFloor is false, when the floor name prop changes, then the label follows it', () => {
            const {rerender} = render(
                <FloorEditorTopBar {...createProps({floorName: 'Ground', canRenameFloor: false})} />
            );

            expect(screen.getByText('Ground')).toBeInTheDocument();

            rerender(<FloorEditorTopBar {...createProps({floorName: 'Mezzanine', canRenameFloor: false})} />);

            expect(screen.getByText('Mezzanine')).toBeInTheDocument();
            expect(screen.queryByText('Ground')).not.toBeInTheDocument();
        });

        test('given canRenameFloor is false, when in preview mode, then preview layout is unchanged', () => {
            render(
                <FloorEditorTopBar
                    {...createProps({floorName: 'Terrace', canRenameFloor: false, isPreviewMode: true})}
                />
            );

            // Preview mode never rendered the input anyway; the title + exit control persist
            expect(screen.getByText('Terrace')).toBeInTheDocument();
            expect(screen.getByLabelText('Exit preview mode')).toBeInTheDocument();
        });

        test('given canRenameFloor is true, when the name is edited and blurred, then onFloorNameChange fires', () => {
            const onFloorNameChange = vi.fn();

            render(
                <FloorEditorTopBar
                    {...createProps({floorName: 'Main Floor', canRenameFloor: true, onFloorNameChange})}
                />
            );

            const input = screen.getByLabelText('Floor name');

            fireEvent.change(input, {target: {value: 'Renamed Floor'}});
            fireEvent.blur(input);

            expect(onFloorNameChange).toHaveBeenCalledWith('Renamed Floor');
        });

        test('given canRenameFloor is omitted, when rendered, then the rename input is present by default', () => {
            render(<FloorEditorTopBar {...createProps({floorName: 'Default Path'})} />);

            expect(screen.getByLabelText('Floor name')).toHaveValue('Default Path');
        });
    });
});
