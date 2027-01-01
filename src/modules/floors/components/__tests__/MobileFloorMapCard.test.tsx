import {render, screen, fireEvent} from '@testing-library/react';
import {describe, expect, test, vi, beforeEach} from 'vitest';

import type {FloorMap} from '@/types/firestore';
import MobileFloorMapCard from '@modules/floors/components/MobileFloorMapCard';
import type {MobileFloorMapCardProps} from '@modules/floors/types';
import {createDenyAllGate, createPermissionGate, createRoleGate} from '@/testing/permissionGate';
import {PermissionAction} from '@/utils/permission';
import {formatDateTime} from '@utils/date-utils';

const mockUsePermissionGate = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/permissions.hooks', () => ({
    usePermissionGate: mockUsePermissionGate,
}));

const mockUseTables = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/tables.hooks', () => ({useTablesByFloorMap: mockUseTables}));

const shown = (date: string) => formatDateTime(date).replace(' - ', ' • ');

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
    onDuplicate: vi.fn(),
    onDelete: vi.fn(),
};

function renderComponent(props: Partial<MobileFloorMapCardProps> = {}): ReturnType<typeof render> {
    return render(<MobileFloorMapCard {...defaultProps} {...props} />);
}

describe('MobileFloorMapCard', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUseTables.mockReturnValue({data: undefined});
        // Default: a role with every floors bit, so the pre-existing action-menu
        // assertions keep their meaning. Suites asserting hiding override this.
        mockUsePermissionGate.mockReturnValue(createPermissionGate());
    });

    // ── Render basic info ──
    test('renders floor map name', () => {
        renderComponent({floorMap: createMockFloorMap({name: 'VIP Lounge'})});

        expect(screen.getByText('VIP Lounge')).toBeInTheDocument();
    });

    test('renders dimensions', () => {
        renderComponent();

        expect(screen.getByText('1200 × 800')).toBeInTheDocument();
    });

    test('renders created date', () => {
        renderComponent();

        expect(screen.getByText(`Created at ${shown('2026-06-18T10:00:00Z')}`)).toBeInTheDocument();
    });

    test('renders last update date', () => {
        renderComponent({
            floorMap: createMockFloorMap({
                createdAt: '2026-06-18T10:00:00Z',
                updatedAt: '2026-06-20T14:30:00Z',
            }),
        });

        expect(screen.getByText(`Last updated ${shown('2026-06-20T14:30:00Z')}`)).toBeInTheDocument();
    });

    test('shows the number of floors and draws only the first one', () => {
        const table = {venueId: 'venue-123', floorMapId: 'map-123', shape: 'square', capacity: 4, positionX: 100, positionY: 100};

        mockUseTables.mockReturnValue({data: [{...table, id: 'a', label: 'T1'}, {...table, id: 'b', label: 'T2', level: 2, capacity: 8}]});
        const {rerender} = renderComponent();

        expect(screen.getByText('Floors: 1')).toBeInTheDocument();
        expect(screen.getByRole('img', {name: 'Floor preview: Test Floor'}).querySelectorAll('[data-seats]')).toHaveLength(1);
        rerender(<MobileFloorMapCard {...defaultProps} floorMap={createMockFloorMap({
            secondLevel: {canvasWidth: 1200, canvasHeight: 800, gridStep: 24, backgroundColor: '#333333'},
        })}/>);
        expect(screen.getByText('Floors: 2')).toBeInTheDocument();
        expect(screen.getByRole('img', {name: 'Floor preview: Test Floor'}).querySelectorAll('[data-seats]')).toHaveLength(1);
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

        expect(onSetActive).toHaveBeenCalledWith('map-123', true);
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

    describe('floor mutation gates', () => {
        test('given floors UPDATE, when the card renders, then the overflow button is offered', () => {
            // GIVEN a role that may update floors
            mockUsePermissionGate.mockReturnValue(createRoleGate({resources: ['floors']}));

            // WHEN the card renders
            renderComponent();

            // THEN the action affordance is present
            expect(screen.getByLabelText('Actions for Test Floor')).toBeInTheDocument();
        });

        test('given no floors UPDATE and no DELETE, when the card renders, then the overflow button is hidden', () => {
            // GIVEN a read-only floors role
            mockUsePermissionGate.mockReturnValue(createRoleGate({}));

            // WHEN the card renders
            renderComponent();

            // THEN the card is purely informational
            expect(screen.queryByLabelText('Actions for Test Floor')).not.toBeInTheDocument();
        });

        test('given no floors UPDATE and no DELETE, when the card renders, then the floor data is still shown', () => {
            // GIVEN a read-only floors role
            mockUsePermissionGate.mockReturnValue(createRoleGate({}));

            // WHEN the card renders
            renderComponent();

            // THEN the summary remains readable
            expect(screen.getByText('Test Floor')).toBeInTheDocument();
            expect(screen.getByText('1200 × 800')).toBeInTheDocument();
        });

        test('given no floors UPDATE, when the action menu opens, then only Delete is offered', () => {
            // GIVEN a delete-only role
            mockUsePermissionGate.mockReturnValue(createPermissionGate({
                can: (_resource, action) => action === PermissionAction.DELETE,
            }));

            // WHEN the overflow menu is opened
            renderComponent();
            fireEvent.click(screen.getByLabelText('Actions for Test Floor'));

            // THEN the update-only entries are absent
            expect(screen.queryByText('Edit')).not.toBeInTheDocument();
            expect(screen.queryByText('Activate')).not.toBeInTheDocument();
            expect(screen.getByText('Delete')).toBeInTheDocument();
        });

        test('given no floors DELETE, when the action menu opens, then the destructive entry is absent', () => {
            // GIVEN an update-only role
            mockUsePermissionGate.mockReturnValue(createPermissionGate({
                can: (resource, action) => resource === 'floors' && action === PermissionAction.UPDATE,
            }));

            // WHEN the overflow menu is opened
            renderComponent();
            fireEvent.click(screen.getByLabelText('Actions for Test Floor'));

            // THEN only the update entries remain
            expect(screen.getByText('Edit')).toBeInTheDocument();
            expect(screen.getByText('Activate')).toBeInTheDocument();
            expect(screen.queryByText('Delete')).not.toBeInTheDocument();
        });

        test('given an unresolved gate, when the card renders, then the overflow button is hidden', () => {
            // GIVEN the role document has not settled — fail closed
            mockUsePermissionGate.mockReturnValue(createDenyAllGate({isReady: false}));

            // WHEN the card renders
            renderComponent();

            // THEN nothing mutating is offered
            expect(screen.queryByLabelText('Actions for Test Floor')).not.toBeInTheDocument();
        });
    });

    test('offers Duplicate only to roles that may create both floors and tables', () => {
        const onDuplicate = vi.fn();
        const map = createMockFloorMap({name: 'Terrace'});
        const gate = (...resources: string[]) => createPermissionGate({
            can: (resource, action) => action === PermissionAction.CREATE && resources.includes(resource),
        });

        mockUsePermissionGate.mockReturnValue(gate('floors'));
        const {unmount} = renderComponent({floorMap: map});
        expect(screen.queryByLabelText('Actions for Terrace')).not.toBeInTheDocument();
        unmount();

        mockUsePermissionGate.mockReturnValue(gate('floors', 'tables'));
        renderComponent({floorMap: map, onDuplicate});
        fireEvent.click(screen.getByLabelText('Actions for Terrace'));
        expect(screen.queryByText('Edit')).not.toBeInTheDocument();
        fireEvent.click(screen.getByText('Duplicate'));
        expect(onDuplicate).toHaveBeenCalledWith(map);
    });

    test('does not offer Delete to a role that may delete floors but not the tables on them', () => {
        mockUsePermissionGate.mockReturnValue(createPermissionGate({
            can: (resource, action) => resource === 'floors' && action === PermissionAction.DELETE,
        }));
        renderComponent({floorMap: createMockFloorMap({name: 'Terrace'})});
        expect(screen.queryByLabelText('Actions for Terrace')).not.toBeInTheDocument();
    });

    test('a floor without a size shows a dash instead of zero', () => {
        renderComponent({floorMap: createMockFloorMap({canvasWidth: 0, canvasHeight: 0})});

        expect(screen.queryByText(/0 × 0/)).not.toBeInTheDocument();
        expect(screen.getAllByText('—').length).toBeGreaterThan(0);
    });
});
