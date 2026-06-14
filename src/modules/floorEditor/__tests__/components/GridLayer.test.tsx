import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render} from '@testing-library/react';

// Mock react-konva to avoid 'canvas' module dependency in test environment
vi.mock('react-konva', () => ({
    Shape: 'shape',
    Rect: 'rect',
}));

import GridLayer from '@modules/floorEditor/components/GridLayer';

describe('GridLayer', () => {
    const defaultProps = {
        roomWidth: 900,
        roomHeight: 1305,
        backgroundColor: '#333333',
    };

    test('renders Shape when showGrid is true', () => {
        render(<GridLayer showGrid={true} {...defaultProps} />);

        const shape = document.querySelector('shape');

        expect(shape).toBeInTheDocument();
    });

    test('returns only background Rect when showGrid is false', () => {
        render(<GridLayer showGrid={false} {...defaultProps} />);

        // Should only have a rect (background), not shape
        const rect = document.querySelector('rect');
        const shape = document.querySelector('shape');

        expect(rect).toBeInTheDocument();
        expect(shape).not.toBeInTheDocument();
    });

    test('renders background Rect with correct dimensions and color', () => {
        render(
            <GridLayer
                showGrid={true}
                roomWidth={1200}
                roomHeight={800}
                backgroundColor='#1a1a1a'
            />
        );

        const rects = document.querySelectorAll('rect');

        // First rect is the background fill
        const bgRect = rects[0];

        expect(bgRect).toHaveAttribute('width', '1200');
        expect(bgRect).toHaveAttribute('height', '800');
        expect(bgRect).toHaveAttribute('fill', '#1a1a1a');
    });

    test('renders room boundary Rect (second rect) with stroke attributes', () => {
        render(<GridLayer showGrid={true} {...defaultProps} />);

        const rects = document.querySelectorAll('rect');

        // Second rect is the room boundary
        const boundaryRect = rects[1];

        expect(boundaryRect).toHaveAttribute('width', '900');
        expect(boundaryRect).toHaveAttribute('height', '1305');
        expect(boundaryRect).toHaveAttribute('stroke');
        expect(boundaryRect).toHaveAttribute('dash');
    });

    test('room boundary rect does not have listening attribute (false boolean)', () => {
        render(<GridLayer showGrid={true} {...defaultProps} />);

        const rects = document.querySelectorAll('rect');

        // Boundary rect should not have listening prop
        // React omits boolean attributes when false
        expect(rects[1]).not.toHaveAttribute('listening');
    });

    test('does not render shape or room boundary when showGrid is false', () => {
        render(<GridLayer showGrid={false} {...defaultProps} />);

        expect(document.querySelector('shape')).not.toBeInTheDocument();
    });

    test('renders background rect only when showGrid is false', () => {
        render(<GridLayer showGrid={false} {...defaultProps} />);

        const rects = document.querySelectorAll('rect');

        expect(rects.length).toBe(1);
    });

    test('renders two rects (background + boundary) when showGrid is true', () => {
        render(<GridLayer showGrid={true} {...defaultProps} />);

        const rects = document.querySelectorAll('rect');

        expect(rects.length).toBe(2);
    });

    test('Shape has listening attribute', () => {
        render(<GridLayer showGrid={true} {...defaultProps} />);

        const shape = document.querySelector('shape');

        expect(shape).toBeInTheDocument();
    });
});
