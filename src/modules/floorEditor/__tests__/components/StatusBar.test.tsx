import {describe, expect, test, vi} from 'vitest';
import {fireEvent, render, screen} from '@testing-library/react';

import StatusBar from '@modules/floorEditor/components/StatusBar';

describe('StatusBar', () => {
    test('explains snapping and forwards changes from the toggle', async () => {
        const onSnapChange = vi.fn();

        render(<StatusBar cursorPosition={null} zoomPercent={100} snap onSnapChange={onSnapChange}/>);
        fireEvent.mouseOver(screen.getByText('Snap to grid'));
        expect(await screen.findByRole('tooltip')).toHaveTextContent('objects snap to grid lines');
        fireEvent.click(screen.getByRole('switch', {name: 'Snap to grid'}));
        expect(onSnapChange).toHaveBeenCalledWith(false);
    });

    test('renders with data-testid', () => {
        render(<StatusBar cursorPosition={null} zoomPercent={100} />);

        expect(screen.getByTestId('floor-editor-statusbar')).toBeInTheDocument();
    });

    test('renders zoom level when no cursor position', () => {
        render(<StatusBar cursorPosition={null} zoomPercent={75} />);

        expect(screen.getByText('Zoom: 75%')).toBeInTheDocument();
    });

    test('renders cursor position and zoom when cursor provided', () => {
        render(<StatusBar cursorPosition={{x: 345, y: 658}} zoomPercent={75} />);

        // Use text match function since whitespace between elements is normalized
        expect(screen.getByText((content) => {
            return content.includes('x: 345') && content.includes('y: 658') && content.includes('Zoom: 75%');
        })).toBeInTheDocument();
    });

    test('renders zero zoom (auto-fitted)', () => {
        render(<StatusBar cursorPosition={null} zoomPercent={0} />);

        expect(screen.getByText('Zoom: 0%')).toBeInTheDocument();
    });

    test('renders at 100% zoom (2x fitted)', () => {
        render(<StatusBar cursorPosition={null} zoomPercent={100} />);

        expect(screen.getByText('Zoom: 100%')).toBeInTheDocument();
    });

    test('renders 500% zoom display', () => {
        render(<StatusBar cursorPosition={null} zoomPercent={500} />);

        expect(screen.getByText('Zoom: 500%')).toBeInTheDocument();
    });

    test('has correct ARIA attributes', () => {
        render(<StatusBar cursorPosition={null} zoomPercent={100} />);

        const bar = screen.getByTestId('floor-editor-statusbar');

        expect(bar).toHaveAttribute('role', 'status');
        expect(bar).toHaveAttribute('aria-live', 'polite');
        expect(bar).toHaveAttribute('aria-label', 'Status bar');
    });

    test('content is right-aligned', () => {
        render(<StatusBar cursorPosition={null} zoomPercent={100} />);

        const bar = screen.getByTestId('floor-editor-statusbar');

        // The container should have justifyContent flex-end
        expect(bar).toHaveStyle('justify-content: flex-end');
    });

    test('warns about one table that overlaps, and about more of them', () => {
        const {rerender} = render(<StatusBar cursorPosition={null} zoomPercent={100} overlapCount={1} />);

        expect(screen.getByText('1 table overlaps')).toBeInTheDocument();
        rerender(<StatusBar cursorPosition={null} zoomPercent={100} overlapCount={2} />);
        expect(screen.getByText('2 tables overlap')).toBeInTheDocument();
    });
});
