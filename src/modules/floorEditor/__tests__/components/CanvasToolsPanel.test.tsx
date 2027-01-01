import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, test, vi} from 'vitest';

import {ThemeProvider} from '@utils/mui';
import {CanvasToolsPanel} from '@modules/floorEditor/components/CanvasToolsPanel';

describe('CanvasToolsPanel', () => {
    test('shows the snapping explanation when hovering the label and toggles snapping', async () => {
        const onSnap = vi.fn();

        render(<ThemeProvider><CanvasToolsPanel snap onSnap={onSnap}/></ThemeProvider>);
        fireEvent.mouseOver(screen.getByText('Snap to grid'));
        expect(await screen.findByRole('tooltip')).toHaveTextContent('objects snap to grid lines');
        fireEvent.click(screen.getByRole('switch', {name: 'Snap to grid'}));
        expect(onSnap).toHaveBeenCalledWith(false);
    });

    test('switches tools and only enables layout actions for a sufficient selection', () => {
        const onMode = vi.fn();
        const onLayout = vi.fn();
        const {rerender} = render(<ThemeProvider><CanvasToolsPanel mode='multi' count={2} onMode={onMode} onLayout={onLayout}/></ThemeProvider>);

        expect(screen.getByRole('button', {name: 'Multi-select'})).toHaveAttribute('aria-pressed', 'true');
        fireEvent.click(screen.getByRole('button', {name: 'Measure'}));
        expect(onMode).toHaveBeenCalledWith('measure');
        fireEvent.click(screen.getByRole('button', {name: 'Left'}));
        expect(onLayout).toHaveBeenCalledWith('left');
        expect(screen.getByRole('button', {name: 'Horizontal'})).toBeDisabled();

        rerender(<ThemeProvider><CanvasToolsPanel mode='multi' count={3} onMode={onMode} onLayout={onLayout}/></ThemeProvider>);
        fireEvent.click(screen.getByRole('button', {name: 'Horizontal'}));
        expect(onLayout).toHaveBeenCalledWith('horizontal');
    });

    test('pressing the measuring tool again goes back to selecting', () => {
        const onMode = vi.fn();

        render(<ThemeProvider><CanvasToolsPanel mode='measure' onMode={onMode}/></ThemeProvider>);
        fireEvent.click(screen.getByRole('button', {name: 'Measure'}));
        expect(onMode).toHaveBeenCalledWith('select');
    });
});
