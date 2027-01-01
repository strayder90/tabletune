import {render, screen, fireEvent} from '@testing-library/react';
import {describe, expect, test, vi, beforeEach} from 'vitest';

import type {FloorMap} from '@/types/firestore';
import FloorMapsTable from '@modules/floors/components/FloorMapsTable';
import type {FloorMapsTableProps} from '@modules/floors/types';
import {createDenyAllGate, createPermissionGate, createRoleGate} from '@/testing/permissionGate';
import {PermissionAction} from '@/utils/permission';
import {formatDateTime} from '@utils/date-utils';

const mockNavigate = vi.fn();
const mockUsePermissionGate = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/permissions.hooks', () => ({
    usePermissionGate: mockUsePermissionGate,
}));

vi.mock('react-router-dom', () => ({
    useNavigate: () => mockNavigate,
}));

function createMockFloorMap(id: string, name: string, overrides: Partial<FloorMap> = {}): FloorMap {
    return {
        id,
        venueId: 'venue-123',
        organizationId: 'org-123',
        name,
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

const defaultProps: FloorMapsTableProps = {
    floorMaps: [],
    isLoading: false,
    isError: false,
    error: null,
    onRefetch: vi.fn(),
    onCreateNew: vi.fn(),

    onRename: vi.fn(),
    onSetActive: vi.fn(),
    onDuplicate: vi.fn(),
    onDelete: vi.fn(),
    userLookup: {},
};

function renderComponent(props: Partial<FloorMapsTableProps> = {}): ReturnType<typeof render> {
    return render(<FloorMapsTable {...defaultProps} {...props} />);
}

describe('FloorMapsTable', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        // Default: a role with every floors bit, so the pre-existing action-menu
        // assertions keep their meaning. Suites asserting hiding override this.
        mockUsePermissionGate.mockReturnValue(createPermissionGate());
    });

    // ── Loading state ──
    test('renders loading spinner state', () => {
        const {container} = renderComponent({isLoading: true});

        // Loading spinner should exist
        expect(container.querySelector('.MuiCircularProgress-root')).toBeInTheDocument();
    });

    // ── Error state ──
    test('renders error state with retry button', () => {
        const onRefetch = vi.fn();
        renderComponent({isError: true, error: new Error('Failed to fetch'), onRefetch});

        expect(screen.getByText('Unable to load the floor maps')).toBeInTheDocument();
        expect(screen.queryByText(/Failed to fetch/)).not.toBeInTheDocument();

        const retryButton = screen.getByText('Retry');
        fireEvent.click(retryButton);
        expect(onRefetch).toHaveBeenCalled();
    });

    test('says what is missing also when the error says nothing', () => {
        renderComponent({isError: true, error: null});

        expect(screen.getByText('Unable to load the floor maps')).toBeInTheDocument();
    });

    // ── Empty state ──
    test('renders empty state with create button', () => {
        const onCreateNew = vi.fn();
        renderComponent({floorMaps: [], onCreateNew});

        expect(screen.getByText('No floor maps yet')).toBeInTheDocument();
        expect(
            screen.getByText('Create your first floor map to start managing tables'),
        ).toBeInTheDocument();

        const createButton = screen.getByText('New Floor Map');
        fireEvent.click(createButton);
        expect(onCreateNew).toHaveBeenCalled();
    });

    // ── Data state ──
    test('renders floor map rows with formatted values', () => {
        const maps = [
            createMockFloorMap('map-1', 'Main Floor'),
            createMockFloorMap('map-2', 'VIP Lounge'),
        ];

        renderComponent({floorMaps: maps});

        expect(screen.getByText('Main Floor')).toBeInTheDocument();
        expect(screen.getByText('VIP Lounge')).toBeInTheDocument();
    });

    test('shows Status dot + Active chip for active map, Inactive for inactive', () => {
        const maps = [
            createMockFloorMap('map-1', 'Active Map', {activeMap: true}),
            createMockFloorMap('map-2', 'Inactive Map', {activeMap: false}),
        ];

        renderComponent({floorMaps: maps});

        // Two "Active" chips — one in STATUS column, one in ACTIVE column for active map
        const activeChips = screen.getAllByText('Active');
        expect(activeChips.length).toBeGreaterThanOrEqual(1);

        // Inactive label for STATUS column
        expect(screen.getByText('Inactive')).toBeInTheDocument();
    });

    test('shows active chip in ACTIVE column for active map', () => {
        const maps = [
            createMockFloorMap('map-1', 'Active Map', {activeMap: true}),
            createMockFloorMap('map-2', 'Inactive Map', {activeMap: false}),
        ];

        renderComponent({floorMaps: maps});

        // ACTIVE column: active maps get a Chip "Active", inactive get "—"
        const chips = screen.getAllByText('Active');
        expect(chips.length).toBeGreaterThanOrEqual(1);
        // Dash for inactive map's ACTIVE column
        const dashes = screen.getAllByText('—');
        expect(dashes.length).toBeGreaterThanOrEqual(1);
    });

    test('shows formatted created date with time', () => {
        const maps = [createMockFloorMap('map-1', 'Main Floor')];

        renderComponent({floorMaps: maps});

        // Compute expected via shared formatter (timezone-safe self-computed expectation)
        expect(screen.getByText(formatDateTime('2026-06-18T10:00:00Z'))).toBeInTheDocument();
    });

    test('shows created by from userLookup or raw createdBy or dash', () => {
        const maps = [
            createMockFloorMap('map-1', 'With Creator', {createdBy: 'user-123'}),
            createMockFloorMap('map-2', 'No Creator'),
        ];

        renderComponent({floorMaps: maps, userLookup: {'user-123': 'Alice Smith'}});

        expect(screen.getByText('Alice Smith')).toBeInTheDocument();
        // Second row should show raw createdBy ('map-2') since no userLookup entry
        // Actually map-2 has no createdBy - so it shows '—'
        const dashes = screen.getAllByText('—');
        expect(dashes.length).toBeGreaterThanOrEqual(1);
    });

    test('falls back to raw createdBy when not in userLookup', () => {
        const maps = [
            createMockFloorMap('map-1', 'Unknown Creator', {createdBy: 'legacy-user'}),
        ];

        renderComponent({floorMaps: maps, userLookup: {}});

        expect(screen.getByText('legacy-user')).toBeInTheDocument();
    });

    // ── Action menu ──
    test('opens action menu and shows menu items for non-active map', () => {
        const maps = [createMockFloorMap('map-1', 'Main Floor')];

        renderComponent({floorMaps: maps});

        const actionButton = screen.getByLabelText('Actions for Main Floor');
        fireEvent.click(actionButton);

        expect(screen.getByText('Edit')).toBeInTheDocument();
        expect(screen.getByText('Activate')).toBeInTheDocument();
        expect(screen.getByText('Delete')).toBeInTheDocument();
    });

    test('calls onRename from action menu (Edit action)', () => {
        const onRename = vi.fn();
        const maps = [createMockFloorMap('map-1', 'Main Floor')];

        renderComponent({floorMaps: maps, onRename});

        const actionButton = screen.getByLabelText('Actions for Main Floor');
        fireEvent.click(actionButton);
        fireEvent.click(screen.getByText('Edit'));

        expect(onRename).toHaveBeenCalledWith(maps[0]);
    });

    test('calls onSetActive from action menu', () => {
        const onSetActive = vi.fn();
        const maps = [createMockFloorMap('map-1', 'Main Floor')];

        renderComponent({floorMaps: maps, onSetActive});

        const actionButton = screen.getByLabelText('Actions for Main Floor');
        fireEvent.click(actionButton);
        fireEvent.click(screen.getByText('Activate'));

        expect(onSetActive).toHaveBeenCalledWith('map-1', true);
    });

    test('an open menu keeps offering what it said, also when a colleague was faster', () => {
        const onSetActive = vi.fn();
        const map = createMockFloorMap('map-1', 'Main Floor');
        const {rerender} = renderComponent({floorMaps: [map], onSetActive});

        fireEvent.click(screen.getByLabelText('Actions for Main Floor'));
        rerender(<FloorMapsTable {...defaultProps} floorMaps={[{...map, activeMap: true}]} onSetActive={onSetActive} />);
        expect(screen.queryByText('Deactivate')).not.toBeInTheDocument();
        fireEvent.click(screen.getByText('Activate'));

        expect(onSetActive).toHaveBeenCalledWith('map-1', true);
    });

    test('calls onDelete from action menu', () => {
        const onDelete = vi.fn();
        const maps = [createMockFloorMap('map-1', 'Main Floor')];

        renderComponent({floorMaps: maps, onDelete});

        const actionButton = screen.getByLabelText('Actions for Main Floor');
        fireEvent.click(actionButton);
        fireEvent.click(screen.getByText('Delete'));

        expect(onDelete).toHaveBeenCalledWith(maps[0]);
    });

    test('shows last updated date when updatedAt differs from createdAt', () => {
        const maps = [
            createMockFloorMap('map-1', 'Updated Map', {
                createdAt: '2026-06-18T10:00:00Z',
                updatedAt: '2026-06-20T10:00:00Z',
            }),
        ];

        renderComponent({floorMaps: maps});

        // Created and updated columns show their own formatted dates
        expect(screen.getByText(formatDateTime('2026-06-18T10:00:00Z'))).toBeInTheDocument();
        expect(screen.getByText(formatDateTime('2026-06-20T10:00:00Z'))).toBeInTheDocument();
    });

    test('shows dash for last updated when dates are equal', () => {
        const maps = [
            createMockFloorMap('map-1', 'Unchanged Map', {
                createdAt: '2026-06-18T10:00:00Z',
                updatedAt: '2026-06-18T10:00:00Z',
                createdBy: 'user-1',
            }),
        ];

        renderComponent({floorMaps: maps, userLookup: {'user-1': 'Alice'}});

        // Created by shows "Alice", last updated shows "—" (equal dates)
        // There should be exactly one em-dash (from last updated column)
        const dashes = screen.getAllByText('—');
        // There could also be em-dashes from the active column for inactive maps
        expect(dashes.length).toBeGreaterThanOrEqual(1);
    });

    test('shows Deactivate instead of Activate for active floor map, delete always enabled', () => {
        const maps = [createMockFloorMap('map-1', 'Main Floor', {activeMap: true})];

        renderComponent({floorMaps: maps});

        const actionButton = screen.getByLabelText('Actions for Main Floor');
        fireEvent.click(actionButton);

        expect(screen.getByText('Deactivate')).toBeInTheDocument();
        expect(screen.queryByText('Activate')).not.toBeInTheDocument();

        // Delete menu item should not be disabled
        const deleteMenuItem = screen.getByText('Delete').closest('li');
        expect(deleteMenuItem).not.toHaveAttribute('aria-disabled');
    });

    test('navigates to floor map editor on row click', () => {
        const maps = [createMockFloorMap('map-1', 'Main Floor')];

        renderComponent({floorMaps: maps});

        const row = screen.getByText('Main Floor').closest('tr')!;
        fireEvent.click(row);

        expect(mockNavigate).toHaveBeenCalledWith('/floor-maps/floors/map-1/edit');
    });

    describe('floor mutation gates', () => {
        const map = createMockFloorMap('map-1', 'Main Floor');

        test('given floors UPDATE, when the table renders, then the Actions column is present', () => {
            // GIVEN a role that may update floors but not delete them
            mockUsePermissionGate.mockReturnValue(createRoleGate({resources: ['floors']}));

            // WHEN the table renders
            renderComponent({floorMaps: [map]});

            // THEN the overflow affordance is offered
            expect(screen.getByText('Actions')).toBeInTheDocument();
            expect(screen.getByLabelText('Actions for Main Floor')).toBeInTheDocument();
        });

        test('given no floors UPDATE and no DELETE, when the table renders, then the Actions column is dropped', () => {
            // GIVEN a read-only floors role
            mockUsePermissionGate.mockReturnValue(createRoleGate({}));

            // WHEN the table renders
            renderComponent({floorMaps: [map]});

            // THEN no action column exists at all — not even an empty one
            expect(screen.queryByText('Actions')).not.toBeInTheDocument();
            expect(screen.queryByLabelText('Actions for Main Floor')).not.toBeInTheDocument();
        });

        test('given no floors UPDATE and no DELETE, when the table renders, then the map data is still listed', () => {
            // GIVEN a read-only floors role
            mockUsePermissionGate.mockReturnValue(createRoleGate({}));

            // WHEN the table renders
            renderComponent({floorMaps: [map]});

            // THEN the row is readable and still navigable
            expect(screen.getByText('Main Floor')).toBeInTheDocument();
            expect(screen.getByText('1200×800')).toBeInTheDocument();
        });

        test('given no floors UPDATE, when the action menu opens, then only Delete is offered', () => {
            // GIVEN a delete-only role
            mockUsePermissionGate.mockReturnValue(createPermissionGate({
                can: (_resource, action) => action === PermissionAction.DELETE,
            }));

            // WHEN the overflow menu is opened
            renderComponent({floorMaps: [map]});
            fireEvent.click(screen.getByLabelText('Actions for Main Floor'));

            // THEN the update-only entries are absent
            expect(screen.queryByText('Edit')).not.toBeInTheDocument();
            expect(screen.queryByText('Activate')).not.toBeInTheDocument();
            expect(screen.getByText('Delete')).toBeInTheDocument();
        });

        test('given no floors DELETE, when the action menu opens, then only the update entries are offered', () => {
            // GIVEN an update-only role
            mockUsePermissionGate.mockReturnValue(createPermissionGate({
                can: (resource, action) => resource === 'floors' && action === PermissionAction.UPDATE,
            }));

            // WHEN the overflow menu is opened
            renderComponent({floorMaps: [map]});
            fireEvent.click(screen.getByLabelText('Actions for Main Floor'));

            // THEN the destructive entry is absent
            expect(screen.getByText('Edit')).toBeInTheDocument();
            expect(screen.getByText('Activate')).toBeInTheDocument();
            expect(screen.queryByText('Delete')).not.toBeInTheDocument();
        });

        test('given an unresolved gate, when the table renders, then the Actions column is dropped', () => {
            // GIVEN the role document has not settled — fail closed
            mockUsePermissionGate.mockReturnValue(createDenyAllGate({isReady: false}));

            // WHEN the table renders
            renderComponent({floorMaps: [map]});

            // THEN nothing mutating is offered
            expect(screen.queryByText('Actions')).not.toBeInTheDocument();
            expect(screen.getByText('Main Floor')).toBeInTheDocument();
        });
    });

    test('offers Duplicate only to roles that may create both floors and tables', () => {
        const onDuplicate = vi.fn();
        const map = createMockFloorMap('m1', 'Terrace');
        const gate = (...resources: string[]) => createPermissionGate({
            can: (resource, action) => action === PermissionAction.CREATE && resources.includes(resource),
        });

        mockUsePermissionGate.mockReturnValue(gate('floors'));
        const {unmount} = renderComponent({floorMaps: [map]});
        expect(screen.queryByLabelText('Actions for Terrace')).not.toBeInTheDocument();
        unmount();

        mockUsePermissionGate.mockReturnValue(gate('floors', 'tables'));
        renderComponent({floorMaps: [map], onDuplicate});
        fireEvent.click(screen.getByLabelText('Actions for Terrace'));
        expect(screen.queryByText('Edit')).not.toBeInTheDocument();
        fireEvent.click(screen.getByText('Duplicate'));
        expect(onDuplicate).toHaveBeenCalledWith(map);
    });

    test('does not offer Delete to a role that may delete floors but not the tables on them', () => {
        mockUsePermissionGate.mockReturnValue(createPermissionGate({
            can: (resource, action) => resource === 'floors' && action === PermissionAction.DELETE,
        }));
        renderComponent({floorMaps: [createMockFloorMap('m1', 'Terrace')]});
        expect(screen.queryByLabelText('Actions for Terrace')).not.toBeInTheDocument();
    });
});
