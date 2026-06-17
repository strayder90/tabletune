import React from 'react';
import {describe, expect, test, vi, afterEach} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui/ThemeProvider';
import type {FloorMap} from '@/types/firestore';
import MobileFloorMapCard from '@modules/venueSettings/components/MobileFloorMapCard';

function createTimestampWithDate(date: Date): FloorMap['updatedAt'] {
    return {
        seconds: Math.floor(date.getTime() / 1000),
        nanoseconds: 0,
        toDate: () => date,
    } as FloorMap['updatedAt'];
}

function createMockMap(overrides: Partial<FloorMap> = {}): FloorMap {
    const now = new Date();
    const fiveMinAgo = new Date(now.getTime() - 5 * 60 * 1000);
    const tenMinAgo = new Date(now.getTime() - 10 * 60 * 1000);

    return {
        id: 'map-1',
        organizationId: '',
        venueId: 'dev-venue-001',
        name: 'Main Floor',
        activeMap: false,
        canvasWidth: 1200,
        canvasHeight: 800,
        gridStep: 24,
        backgroundColor: '#333333',
        createdAt: createTimestampWithDate(tenMinAgo),
        updatedAt: createTimestampWithDate(fiveMinAgo),
        ...overrides,
    };
}

const defaultProps = {
    floorMap: createMockMap(),
    onOpenEditor: vi.fn(),
    onRename: vi.fn(),
    onSetActive: vi.fn(),
    onDelete: vi.fn(),
};

function renderCard(props: Partial<typeof defaultProps> = {}) {
    return render(
        <ThemeProvider>
            <MobileFloorMapCard {...defaultProps} {...props} />
        </ThemeProvider>
    );
}

describe('MobileFloorMapCard', () => {
    afterEach(() => {
        vi.clearAllMocks();
    });

    test('renders card with map name', () => {
        renderCard();

        expect(screen.getByText('Main Floor')).toBeInTheDocument();
        // Check that "Updated" text is shown
        expect(screen.getByText(/updated/i)).toBeInTheDocument();
    });

    test('renders dimensions and grid info', () => {
        renderCard();

        expect(screen.getByText(/1200×800/)).toBeInTheDocument();
        expect(screen.getByText(/24px/)).toBeInTheDocument();
    });

    test('renders Active chip when map is active', () => {
        renderCard({floorMap: createMockMap({activeMap: true})});

        expect(screen.getByText('Active')).toBeInTheDocument();
    });

    test('does not render Active chip when map is inactive', () => {
        renderCard({floorMap: createMockMap({activeMap: false})});

        expect(screen.queryByText('Active')).not.toBeInTheDocument();
    });

    test('renders Open button and fires callback', () => {
        const onOpenEditor = vi.fn();

        renderCard({onOpenEditor});

        fireEvent.click(screen.getByText('Open'));
        expect(onOpenEditor).toHaveBeenCalledWith('map-1');
    });

    test('opens action menu on ⋮ click', () => {
        renderCard();

        const menuButton = screen.getByRole('button', {name: /Actions for Main Floor/i});

        fireEvent.click(menuButton);

        expect(screen.getByText('Open in Editor')).toBeInTheDocument();
        expect(screen.getByText('Rename')).toBeInTheDocument();
        expect(screen.getByText('Set as Active')).toBeInTheDocument();
        expect(screen.getByText('Delete')).toBeInTheDocument();
    });

    test('menu item triggers onRename', () => {
        const onRename = vi.fn();
        const floorMap = createMockMap();

        renderCard({onRename, floorMap});

        fireEvent.click(screen.getByRole('button', {name: /Actions for Main Floor/i}));
        fireEvent.click(screen.getByText('Rename'));

        expect(onRename).toHaveBeenCalledWith(floorMap);
    });

    test('menu item triggers onSetActive for inactive map', () => {
        const onSetActive = vi.fn();

        renderCard({onSetActive});

        fireEvent.click(screen.getByRole('button', {name: /Actions for Main Floor/i}));
        fireEvent.click(screen.getByText('Set as Active'));

        expect(onSetActive).toHaveBeenCalledWith('map-1');
    });

    test('delete is disabled when map is active', () => {
        renderCard({floorMap: createMockMap({activeMap: true})});

        fireEvent.click(screen.getByRole('button', {name: /Actions for Main Floor/i}));

        const deleteItem = screen.getByText('Delete');

        expect(deleteItem.closest('li')).toHaveAttribute('aria-disabled', 'true');
    });
});
