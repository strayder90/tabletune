import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen} from '@testing-library/react';

vi.mock('@modules/floorEditor/components/FloorCanvas', () => ({
    default: function MockFloorCanvas({eventId}: {eventId: string}) {
        return <div data-testid='mock-floor-canvas' data-event-id={eventId} />;
    },
}));

const mockUseParams = vi.fn();

vi.mock('react-router-dom', () => ({
    useParams: () => mockUseParams(),
}));

import FloorEditorPage from '@modules/floorEditor/pages/FloorEditorPage';

describe('FloorEditorPage', () => {
    afterEach(() => {
        vi.clearAllMocks();
    });

    test('renders FloorCanvas when eventId is present', () => {
        mockUseParams.mockReturnValue({eventId: 'test-event-123'});

        render(<FloorEditorPage />);

        const canvas = screen.getByTestId('mock-floor-canvas');

        expect(canvas).toBeInTheDocument();
        expect(canvas).toHaveAttribute('data-event-id', 'test-event-123');
    });

    test('renders error message when eventId is undefined', () => {
        mockUseParams.mockReturnValue({eventId: undefined});

        render(<FloorEditorPage />);

        expect(screen.getByText('Event ID is missing')).toBeInTheDocument();
        expect(screen.queryByTestId('mock-floor-canvas')).not.toBeInTheDocument();
    });

    test('renders error message when eventId is empty string', () => {
        mockUseParams.mockReturnValue({eventId: ''});

        render(<FloorEditorPage />);

        expect(screen.getByText('Event ID is missing')).toBeInTheDocument();
    });
});
