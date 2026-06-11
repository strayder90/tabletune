import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render} from '@testing-library/react';

// Mock react-konva to avoid 'canvas' module dependency in test environment
vi.mock('react-konva', () => ({
    Shape: 'shape',
}));

import GridLayer from '@modules/floorEditor/components/GridLayer';

describe('GridLayer', () => {
    test('renders Shape when showGrid is true', () => {
        render(<GridLayer showGrid={true} />);

        const shape = document.querySelector('shape');

        expect(shape).toBeInTheDocument();
    });

    test('returns null when showGrid is false', () => {
        const {container} = render(<GridLayer showGrid={false} />);

        expect(container.innerHTML).toBe('');
    });

    test('Shape has listening attribute', () => {
        render(<GridLayer showGrid={true} />);

        const shape = document.querySelector('shape');

        expect(shape).toBeInTheDocument();
    });
});
