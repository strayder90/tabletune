import {describe, expect, test} from 'vitest';
import {render, screen} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import {FloorMapNotice, FloorMapPanel, NoFloorMap} from '@modules/floorEditor/components/FloorMapPanel';

describe('FloorMapPanel', () => {
    test('shows the empty state when no map is assigned', () => {
        render(<ThemeProvider><FloorMapPanel loading={false} hasFloorMap={false}>Canvas</FloorMapPanel></ThemeProvider>);

        expect(screen.getByText('No Floor Map Assigned')).toBeInTheDocument();
        expect(screen.queryByText('Canvas')).not.toBeInTheDocument();
    });

    test('renders the canvas when the map is ready', () => {
        render(<ThemeProvider><FloorMapPanel loading={false} hasFloorMap>Canvas</FloorMapPanel></ThemeProvider>);

        expect(screen.getByText('Canvas')).toBeInTheDocument();
        expect(screen.queryByText('No Floor Map Assigned')).not.toBeInTheDocument();
    });

    test('supports a custom empty message and a map notice', () => {
        render(<ThemeProvider><NoFloorMap compact description='Assign a floor map first.' /><FloorMapNotice message='Table selected' /></ThemeProvider>);

        expect(screen.getByText('Assign a floor map first.')).toBeInTheDocument();
        expect(screen.getByRole('alert')).toHaveTextContent('Table selected');
    });
});
