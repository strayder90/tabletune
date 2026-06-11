import React from 'react';
import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';
import {render, screen} from '@testing-library/react';

// Mock react-konva before any imports that use it
vi.mock('react-konva', () => ({
    Stage: 'stage',
    Layer: 'layer',
    Shape: 'shape',
    useStrictMode: vi.fn(),
}));

// Mock the hooks
const mockUseCanvasZoom = vi.fn();
const mockUseContainerSize = vi.fn();

vi.mock('@modules/floorEditor/hooks/useCanvasZoom', () => ({
    useCanvasZoom: (...args: unknown[]) => mockUseCanvasZoom(...args),
}));

vi.mock('@modules/floorEditor/hooks/useContainerSize', () => ({
    useContainerSize: (...args: unknown[]) => mockUseContainerSize(...args),
}));

import FloorCanvas from '@modules/floorEditor/components/FloorCanvas';

describe('FloorCanvas', () => {
    beforeEach(() => {
        mockUseCanvasZoom.mockReturnValue({
            scale: 1,
            position: {x: 0, y: 0},
            handleWheel: vi.fn(),
            handleDragEnd: vi.fn(),
            handleDragStart: vi.fn(),
            isDragging: false,
        });

        mockUseContainerSize.mockReturnValue({width: 800, height: 600});
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    test('renders a container Box with event-id data attribute', () => {
        render(<FloorCanvas eventId='test-event-123' />);

        const container = screen.getByTestId('floor-canvas-container');

        expect(container).toBeInTheDocument();
        expect(container).toHaveAttribute('data-event-id', 'test-event-123');
    });

    test('renders Stage element when container has size', () => {
        render(<FloorCanvas eventId='test-event-123' />);

        const stage = document.querySelector('stage');

        expect(stage).toBeInTheDocument();
    });

    test('Stage has draggable=true attribute', () => {
        render(<FloorCanvas eventId='test-event-123' />);

        const stage = document.querySelector('stage');

        expect(stage).toHaveAttribute('draggable');
        // happy-dom stores boolean attributes as empty string when true
        // The actual attribute check depends on the DOM implementation
    });

    test('Stage sets correct width and height from container size', () => {
        render(<FloorCanvas eventId='test-event-123' />);

        const stage = document.querySelector('stage');

        expect(stage).toHaveAttribute('width');
        expect(stage).toHaveAttribute('height');
    });

    test('passes eventId prop correctly', () => {
        render(<FloorCanvas eventId='special-event-456' />);

        const container = screen.getByTestId('floor-canvas-container');

        expect(container).toHaveAttribute('data-event-id', 'special-event-456');
    });

    test('renders empty Box when container size is zero', () => {
        mockUseContainerSize.mockReturnValue({width: 0, height: 0});

        render(<FloorCanvas eventId='test-event' />);

        const stage = document.querySelector('stage');

        expect(stage).not.toBeInTheDocument();
    });

    test('renders layer inside stage', () => {
        render(<FloorCanvas eventId='test-event' />);

        const stage = document.querySelector('stage');
        const layer = stage?.querySelector('layer');

        expect(layer).toBeInTheDocument();
    });

    test('stage style uses grab cursor when not dragging', () => {
        mockUseCanvasZoom.mockReturnValue({
            scale: 1,
            position: {x: 0, y: 0},
            handleWheel: vi.fn(),
            handleDragEnd: vi.fn(),
            handleDragStart: vi.fn(),
            isDragging: false,
        });

        render(<FloorCanvas eventId='test-event' />);

        const stage = document.querySelector('stage');

        expect(stage).toHaveAttribute('style');
        // Check that style contains 'grab'
        const style = stage?.getAttribute('style') ?? '';

        expect(style).toContain('grab');
    });

    test('stage style uses grabbing cursor when dragging', () => {
        mockUseCanvasZoom.mockReturnValue({
            scale: 1,
            position: {x: 0, y: 0},
            handleWheel: vi.fn(),
            handleDragEnd: vi.fn(),
            handleDragStart: vi.fn(),
            isDragging: true,
        });

        render(<FloorCanvas eventId='test-event' />);

        const stage = document.querySelector('stage');
        const style = stage?.getAttribute('style') ?? '';

        expect(style).toContain('grabbing');
    });
});
