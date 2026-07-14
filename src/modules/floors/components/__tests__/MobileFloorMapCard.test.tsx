import React from 'react';
import {render, screen, fireEvent} from '@testing-library/react';
import {describe, expect, test, vi, beforeEach} from 'vitest';

import type {FloorMap} from '@/types/firestore';
import MobileFloorMapCard from '@modules/floors/components/MobileFloorMapCard';
import type {MobileFloorMapCardProps} from '@modules/floors/types';

// Mock time-based utils for deterministic output
vi.mock('@modules/floors/utils/floorMapUtils', () => ({
    formatDateTime: vi.fn(
        (d: string | null | undefined) => d ? '18/06/2026 10:00' : '—',
    ),
}));

function createMockFloorMap(overrides: Partial<FloorMap> = {}): FloorMap {
    return {
        id: 'map-123',
        venueId: 'venue-123',
        organizationId: 'org-123',
        name: 'Test Floor',
        activeMap: false,
        canvasWidth: 1200,
        canvasHeight: 800,
        gridStep: 24,
        backgroundColor: '#333333',
        createdAt: '2026-06-18T10:00:00Z',
        updatedAt: '2026-06-18T10:00:00Z',
        ...overrides,
    };
}

const defaultProps: MobileFloorMapCardProps = {
    floorMap: createMockFloorMap(),
    onRename: vi.fn(),
    onSetActive: vi.fn(),
    onDelete: vi.fn(),
};

function renderComponent(props: Partial<MobileFloorMapCardProps> = {}): ReturnType<typeof render> {
    return render(<MobileFloorMapCard {...defaultProps} {...props} />);
}

describe('MobileFloorMapCard', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    // ── Render basic info ──
    test('renders floor map name', () => {
        renderComponent({floorMap: createMockFloorMap({name: 'VIP Lounge'})});

        expect(screen.getByText('VIP Lounge')).toBeInTheDocument();
    });

    test('renders dimensions', () => {
        renderComponent();

        expect(screen.getByText('1200×800')).toBeInTheDocument();
    });

    test('renders created date', () => {
        renderComponent();

        expect(screen.getByText('Created 18/06/2026 10:00')).toBeInTheDocument();
    });

    test('renders last update date', () => {
        renderComponent({
            floorMap: createMockFloorMap({
                createdAt: '2026-06-18T10:00:00Z',
                updatedAt: '2026-06-20T14:30:00Z',
            }),
        });

        expect(screen.getByText('Last update 18/06/2026 10:00')).toBeInTheDocument();
    });

    // ── Status badge ──
    test('shows Active status for active floor map', () => {
        renderComponent({floorMap: createMockFloorMap({activeMap: true})});

        expect(screen.getByText('Active')).toBeInTheDocument();
    });

    test('shows Inactive status for inactive floor map', () => {
        renderComponent({floorMap: createMockFloorMap({activeMap: false})});

        expect(screen.getByText('Inactive')).toBeInTheDocument();
    });

    // ── Action menu ──
    test('opens action menu and shows all items for non-active map', () => {
        renderComponent();

        const actionButton = screen.getByLabelText('Actions for Test Floor');
        fireEvent.click(actionButton);

        expect(screen.getByText('Edit')).toBeInTheDocument();
        expect(screen.getByText('Activate')).toBeInTheDocument();
        expect(screen.getByText('Delete')).toBeInTheDocument();
    });

    test('calls onRename from action menu (Edit action)', () => {
        const onRename = vi.fn();
        const floorMap = createMockFloorMap();
        renderComponent({onRename, floorMap});

        const actionButton = screen.getByLabelText('Actions for Test Floor');
        fireEvent.click(actionButton);
        fireEvent.click(screen.getByText('Edit'));

        expect(onRename).toHaveBeenCalledWith(floorMap);
    });

    test('calls onSetActive from action menu', () => {
        const onSetActive = vi.fn();
        renderComponent({onSetActive});

        const actionButton = screen.getByLabelText('Actions for Test Floor');
        fireEvent.click(actionButton);
        fireEvent.click(screen.getByText('Activate'));

        expect(onSetActive).toHaveBeenCalledWith('map-123');
    });

    test('calls onDelete from action menu', () => {
        const onDelete = vi.fn();
        const floorMap = createMockFloorMap();
        renderComponent({onDelete, floorMap});

        const actionButton = screen.getByLabelText('Actions for Test Floor');
        fireEvent.click(actionButton);
        fireEvent.click(screen.getByText('Delete'));

        expect(onDelete).toHaveBeenCalledWith(floorMap);
    });

    // ── Last update always shown ──
    test('shows last update even when dates are equal', () => {
        renderComponent({
            floorMap: createMockFloorMap({
                createdAt: '2026-06-18T10:00:00Z',
                updatedAt: '2026-06-18T10:00:00Z',
            }),
        });

        expect(screen.getByText(/Last update/)).toBeInTheDocument();
    });

    // ── Color swatch ──
    test('shows background color hex text', () => {
        renderComponent({
            floorMap: createMockFloorMap({backgroundColor: '#1a1a2e'}),
        });

        expect(screen.getByText('#1a1a2e')).toBeInTheDocument();
    });

    // ── Active map behavior ──
    test('shows Deactivate for active floor map, delete always enabled', () => {
        renderComponent({floorMap: createMockFloorMap({activeMap: true})});

        const actionButton = screen.getByLabelText('Actions for Test Floor');
        fireEvent.click(actionButton);

        expect(screen.getByText('Deactivate')).toBeInTheDocument();
        expect(screen.queryByText('Activate')).not.toBeInTheDocument();

        const deleteMenuItem = screen.getByText('Delete').closest('li');
        expect(deleteMenuItem).not.toHaveAttribute('aria-disabled');
    });

    test('action menu responds to click', () => {
        renderComponent();

        const actionButton = screen.getByLabelText('Actions for Test Floor');
        fireEvent.click(actionButton);

        expect(screen.getByText('Edit')).toBeInTheDocument();
    });
});
