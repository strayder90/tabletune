import React from 'react';
import {describe, expect, test} from 'vitest';
import {render, screen} from '@testing-library/react';

import StatusBar from '@modules/floorEditor/components/StatusBar';

describe('StatusBar', () => {
    test('renders with data-testid', () => {
        render(<StatusBar cursorPosition={null} zoomLevel={1} />);

        expect(screen.getByTestId('floor-editor-statusbar')).toBeInTheDocument();
    });

    test('renders zoom level when no cursor position', () => {
        render(<StatusBar cursorPosition={null} zoomLevel={0.75} />);

        expect(screen.getByText('Zoom: 75%')).toBeInTheDocument();
    });

    test('renders cursor position and zoom when cursor provided', () => {
        render(<StatusBar cursorPosition={{x: 345, y: 658}} zoomLevel={0.75} />);

        // Use text match function since whitespace between elements is normalized
        expect(screen.getByText((content) => {
            return content.includes('x: 345') && content.includes('y: 658') && content.includes('Zoom: 75%');
        })).toBeInTheDocument();
    });

    test('renders zero zoom level', () => {
        render(<StatusBar cursorPosition={null} zoomLevel={0} />);

        expect(screen.getByText('Zoom: 0%')).toBeInTheDocument();
    });

    test('renders at 100% zoom', () => {
        render(<StatusBar cursorPosition={null} zoomLevel={1} />);

        expect(screen.getByText('Zoom: 100%')).toBeInTheDocument();
    });

    test('capped at 500% zoom display', () => {
        render(<StatusBar cursorPosition={null} zoomLevel={5} />);

        expect(screen.getByText('Zoom: 500%')).toBeInTheDocument();
    });

    test('has correct ARIA attributes', () => {
        render(<StatusBar cursorPosition={null} zoomLevel={1} />);

        const bar = screen.getByTestId('floor-editor-statusbar');

        expect(bar).toHaveAttribute('role', 'status');
        expect(bar).toHaveAttribute('aria-live', 'polite');
        expect(bar).toHaveAttribute('aria-label', 'Status bar');
    });

    test('content is right-aligned', () => {
        render(<StatusBar cursorPosition={null} zoomLevel={1} />);

        const bar = screen.getByTestId('floor-editor-statusbar');

        // The container should have justifyContent flex-end
        expect(bar).toHaveStyle('justify-content: flex-end');
    });
});
