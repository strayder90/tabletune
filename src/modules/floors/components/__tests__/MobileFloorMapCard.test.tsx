import React from 'react';
import {render, screen, fireEvent} from '@testing-library/react';
import {describe, expect, test, vi, beforeEach} from 'vitest';

import type {FloorMap} from '@/types/firestore';
import MobileFloorMapCard from '@modules/floors/components/MobileFloorMapCard';
import type {MobileFloorMapCardProps} from '@modules/floors/types';

// Mock time-based utils for deterministic output
vi.mock('@modules/floors/utils/floorMapUtils', () => ({
    formatDate: vi.fn(
        (d: string | null | undefined) => d ? 'Jun 18, 2026' : '—',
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
    onOpenEditor: vi.fn(),
    onRename: vi.fn(),
    onSetActive: vi.fn(),
    onDelete: vi.fn(),
    userLookup: {},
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

    test('renders created by from userLookup', () => {
        renderComponent({
            floorMap: createMockFloorMap({createdBy: 'user-123'}),
            userLookup: {'user-123': 'Alice Smith'},
        });

        expect(screen.getByText(/Created.*Jun 18, 2026.*by.*Alice Smith/)).toBeInTheDocument();
    });

    test('falls back to raw createdBy when not in userLookup', () => {
        renderComponent({
            floorMap: createMockFloorMap({createdBy: 'legacy-user'}),
            userLookup: {},
        });

        expect(screen.getByText(/Created.*Jun 18, 2026.*by.*legacy-user/)).toBeInTheDocument();
    });

    test('shows created date without byline when createdBy missing', () => {
        renderComponent({floorMap: createMockFloorMap({createdBy: undefined})});

        expect(screen.getByText(/Created\s+Jun 18, 2026/)).toBeInTheDocument();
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
        expect(screen.queryByText('Open in Editor')).not.toBeInTheDocument();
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

    // ── Last updated ──
    test('shows last updated date when different from createdAt', () => {
        renderComponent({
            floorMap: createMockFloorMap({
                createdAt: '2026-06-18T10:00:00Z',
                updatedAt: '2026-06-20T10:00:00Z',
            }),
        });

        expect(screen.getByText(/Updated/)).toBeInTheDocument();
    });

    test('hides last updated when dates are equal', () => {
        renderComponent({
            floorMap: createMockFloorMap({
                createdAt: '2026-06-18T10:00:00Z',
                updatedAt: '2026-06-18T10:00:00Z',
            }),
        });

        expect(screen.queryByText(/Updated/)).not.toBeInTheDocument();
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
