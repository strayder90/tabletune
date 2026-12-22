# Pagination for Staff and Event Tables Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add 10-item-per-page, page-local MUI pagination to `/admin/staff` and the Table List tab of `/operations/tables/events/2X61pd4IeT6lS0kc3EWJ/manage` without changing data fetching, filters, counts, routes, or responsive card/table layouts.

**Architecture:** Each page keeps its own `useState(1)` and module-level `PAGE_SIZE = 10`, derives `totalPages` and a render-time `safePage`, and slices the already-filtered array only for display. Filter and view controls call page-local wrappers that reset the page to 1 in the same event; no effect, shared component, hook, Redux, or URL state is introduced. Pagination is rendered only for more than one page, with an approved mobile touch-target `sx` and distinct aria labels.

**Tech Stack:** React 19 + TypeScript strict, MUI 9 (`Pagination`, `Box`, `ToggleButtonGroup`), Vitest 4 + React Testing Library + jest-dom, v8 coverage, npm scripts `lint` / `typecheck:prod` / `docs:drift`, mandatory `syncing-docs-to-diff` gate. Host `npx vitest run ...` is primary; Docker fallback `docker exec -w /usr/src/app react_app npx vitest run ...` only if `EACCES` appears.

## Global Constraints

- Approach A only: page-local `useState(1)` plus module-level `const PAGE_SIZE = 10` in each of the two page files; no shared component/hook/utility/barrel export, no module-to-module import for pagination, no Redux state, no URL/search-param state.
- Exact page math in both pages: `totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))`; render-time `safePage = Math.min(page, totalPages)` drives both the display slice and the `Pagination page` prop; no effect-based clamp.
- Display-only slice: `(safePage - 1) * PAGE_SIZE` → `safePage * PAGE_SIZE` of the full filtered array; filtering, sorting, and header counts continue to use the full arrays.
- Pagination markup: `<Pagination size='small' shape='rounded' count={totalPages} page={safePage} onChange={(_event, newPage) => setPage(newPage)}>` inside `<Box sx={{display: 'flex', justifyContent: 'center', mt: 2}}>`, rendered only when `totalPages > 1`.
- Accessible names: `aria-label='Staff pagination'` and `aria-label='Event tables pagination'`; no new `data-testid` anywhere.
- Responsive `sx` on BOTH Pagination elements, exactly:
  ```tsx
  sx={{
      '& .MuiPaginationItem-page, & .MuiPaginationItem-previousNext': {
          minWidth: {xs: 44, sm: 26},
          minHeight: {xs: 44, sm: 'auto'},
      },
  }}
  ```
  Only those two slot selectors; do not target `.MuiPaginationItem-root`, `.MuiPagination-sizeSmall`, `.MuiPagination-ul`, or ellipsis. No height/padding/margin/borderRadius/color overrides. Ellipsis stays compact.
- Staff: mobile `<sm` shows 10 `StaffCards`/page; sm+ keeps the existing `StaffTable` with 10 rows/page and no table-to-card conversion. Pagination is inside the existing `PageScrollArea` after the card stack/table. Header helper remains ``Manage users - ${staffMembers.length} user(s)`` with the existing singular/plural branch.
- Staff page resets on search typing/clear from both `StaffFilters` mounts, role filter, and venue filter. No reset on dialog open/close.
- EventAllTables: Table List tab shows 10 `TableCard`s/page in both grid and list modes; pagination is inside the existing Table List scroll area after the grid/list branch. Floor Plan tab is unchanged. Header count remains ``All Tables (${filteredTables.length})``.
- EventAllTables page resets on guest search typing/clear (TextField `onChange` and clear-adornment call site), stat-card filter clicks including toggle-off, and grid/list view toggle. No reset on tab changes or no-op sort-menu clicks.
- Preserve all current working-tree clear-search work exactly, especially `src/utils/mui/clearSearchAdornment.tsx`, `StaffFilters.tsx`, test ids, placeholders, field/control counts, predicates, label sort, routes, RBAC, Firestore/Redux/query keys, and empty/error/loading states.
- Change only these six existing files: `src/modules/staff/pages/StaffPage.tsx`, `src/modules/tables/pages/EventAllTablesPage.tsx`, `src/modules/staff/pages/__tests__/StaffPage.test.tsx`, `src/modules/tables/pages/__tests__/EventAllTablesPage.test.tsx`, `docs/pages/staff.md`, `docs/pages/tables.md`. No new source/test files; no other docs.
- Committing, pushing, resetting, and stashing are forbidden. Each task ends with `git diff --check`, not a commit; all commits are left to an external process.

---

## File Structure

- Modify: `src/modules/staff/pages/StaffPage.tsx` — page-local pagination state, derived slice/reset wrappers, conditional Pagination inside the existing scroll area.
- Modify: `src/modules/tables/pages/EventAllTablesPage.tsx` — the same page-local pattern for the Table List grid/list branch and its filter/view resets.
- Modify: `src/modules/staff/pages/__tests__/StaffPage.test.tsx` — additive `pagination` describe block after the mobile filter sheet describe.
- Modify: `src/modules/tables/pages/__tests__/EventAllTablesPage.test.tsx` — additive `within` import and `pagination` describe block at the end of the outer describe; preserve pre-existing uncommitted comment removals.
- Modify: `docs/pages/staff.md` — additive header note plus pagination subsection, states/edge-case notes.
- Modify: `docs/pages/tables.md` — additive header note plus Table List pagination subsection and states note.
- Read only during implementation: `docs/superpowers/specs/2026-11-29-pagination-staff-and-event-tables-design.md` and this plan.

---

### Task 1: Staff pagination tests (RED)

**Files:**
- Modify: `src/modules/staff/pages/__tests__/StaffPage.test.tsx` (append inside `describe('StaffPage', ...)`, after the `mobile filter bottom sheet` describe that ends at line 2112)

**Interfaces:**
- Consumes: existing module-scope helpers `renderComponent`, `mockUsers`, `mockUseUsersByOrganization`, `withMobileFiltersViewport`, `screen`, `fireEvent`, `within`, and the real `StaffPage`.
- Produces: failing tests that lock the Staff contract for Tasks 2 and 6; no production code change in this task.

- [ ] **Step 1: Append the complete pagination test block**

Insert immediately before the final `});` of `describe('StaffPage', ...)` (the line after the `mobile filter bottom sheet` describe closing brace):

```tsx

    // ── Pagination (10 users per page) ──

    describe('pagination', () => {
        function makeUsers(count: number) {
            return Array.from({length: count}, (_, index) => ({
                ...mockUsers[index % mockUsers.length],
                id: `page-user-${index + 1}`,
                firstName: `Page${index + 1}`,
                lastName: 'User',
                email: `page${index + 1}@luminus.org`,
                venueIds: index % 2 === 0 ? ['venue-1'] : ['venue-2'],
            }));
        }

        function setUsers(count: number): void {
            mockUseUsersByOrganization.mockReturnValue({
                data: makeUsers(count),
                isLoading: false,
                isError: false,
            });
        }

        test('hides pagination at 10 or fewer users', () => {
            setUsers(10);
            renderComponent();

            expect(screen.queryByRole('navigation', {name: 'Staff pagination'})).not.toBeInTheDocument();
            expect(screen.getByText('Page1 User')).toBeInTheDocument();
            expect(screen.getByText('Page10 User')).toBeInTheDocument();
            expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(11);
            expect(screen.getByText('Manage users - 10 users')).toBeInTheDocument();
        });

        test('shows pagination at 11 users and pages to the second page', () => {
            setUsers(11);
            renderComponent();

            const pagination = screen.getByRole('navigation', {name: 'Staff pagination'});
            expect(within(pagination).getByRole('button', {name: 'page 1'})).toHaveAttribute('aria-current', 'page');
            expect(screen.getByText('Page1 User')).toBeInTheDocument();
            expect(screen.getByText('Page10 User')).toBeInTheDocument();
            expect(screen.queryByText('Page11 User')).not.toBeInTheDocument();
            expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(11);
            expect(screen.getByText('Manage users - 11 users')).toBeInTheDocument();

            fireEvent.click(within(pagination).getByRole('button', {name: 'Go to page 2'}));

            expect(screen.queryByText('Page1 User')).not.toBeInTheDocument();
            expect(screen.getByText('Page11 User')).toBeInTheDocument();
            expect(within(pagination).getByRole('button', {name: 'page 2'})).toHaveAttribute('aria-current', 'page');
        });

        test('renders exactly ten desktop rows on page 2 of twenty users', () => {
            setUsers(20);
            renderComponent();

            fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));

            expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(11);
            expect(screen.queryByText('Page10 User')).not.toBeInTheDocument();
            expect(screen.getByText('Page11 User')).toBeInTheDocument();
            expect(screen.getByText('Page20 User')).toBeInTheDocument();
        });

        test('clamps a stale page into range during render when the user list shrinks', () => {
            setUsers(25);
            const {rerender} = renderComponent();

            fireEvent.click(screen.getByRole('button', {name: 'Go to page 3'}));
            expect(screen.getByText('Page21 User')).toBeInTheDocument();

            setUsers(11);
            rerender(
                <MemoryRouter>
                    <ThemeProvider>
                        <StaffPage />
                    </ThemeProvider>
                </MemoryRouter>
            );

            expect(screen.getByText('Page11 User')).toBeInTheDocument();
            expect(screen.queryByText('Page21 User')).not.toBeInTheDocument();
            const pagination = screen.getByRole('navigation', {name: 'Staff pagination'});
            expect(within(pagination).getByRole('button', {name: 'page 2'})).toHaveAttribute('aria-current', 'page');
        });

        test('resets to page 1 when the desktop search is typed and cleared', () => {
            setUsers(11);
            renderComponent();

            fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));

            const search = screen.getByPlaceholderText('Search users...');
            fireEvent.change(search, {target: {value: 'Page11'}});

            expect(screen.getByText('Page11 User')).toBeInTheDocument();
            expect(screen.queryByText('Page1 User')).not.toBeInTheDocument();
            expect(screen.queryByRole('navigation', {name: 'Staff pagination'})).not.toBeInTheDocument();

            fireEvent.click(within(screen.getByTestId('staff-filters')).getByRole('button', {name: 'Clear search', hidden: true}));

            expect(search).toHaveValue('');
            expect(screen.getByText('Page1 User')).toBeInTheDocument();
            expect(screen.queryByText('Page11 User')).not.toBeInTheDocument();
            expect(screen.getByRole('navigation', {name: 'Staff pagination'})).toBeInTheDocument();
        });

        test('resets to page 1 when the mobile sheet search is typed and cleared', async () => {
            setUsers(11);

            await withMobileFiltersViewport(async () => {
                renderComponent();
                fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));
                fireEvent.click(screen.getByTestId('staff-filters-open'));
                const sheet = await screen.findByTestId('staff-filters-sheet');
                const search = within(sheet).getByPlaceholderText('Search users...');

                fireEvent.change(search, {target: {value: 'Page11'}});

                expect(screen.getByText('Page11 User')).toBeInTheDocument();
                expect(screen.queryByText('Page1 User')).not.toBeInTheDocument();
                expect(screen.queryByRole('navigation', {name: 'Staff pagination'})).not.toBeInTheDocument();

                fireEvent.click(within(sheet).getByRole('button', {name: 'Clear search', hidden: true}));

                expect(search).toHaveValue('');
                expect(screen.getByText('Page1 User')).toBeInTheDocument();
                expect(screen.queryByText('Page11 User')).not.toBeInTheDocument();
                expect(screen.getByRole('navigation', {name: 'Staff pagination'})).toBeInTheDocument();
            });
        });

        test('resets to page 1 when the role filter changes', () => {
            setUsers(12);
            renderComponent();

            fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));
            fireEvent.mouseDown(screen.getAllByRole('combobox')[1]);
            fireEvent.click(within(screen.getByRole('listbox')).getByText('Manager'));

            expect(screen.getByText('Page1 User')).toBeInTheDocument();
            expect(screen.getByText('Page6 User')).toBeInTheDocument();
            expect(screen.queryByText('Page11 User')).not.toBeInTheDocument();
            expect(screen.queryByRole('navigation', {name: 'Staff pagination'})).not.toBeInTheDocument();
        });

        test('resets to page 1 when the venue filter changes', () => {
            setUsers(12);
            renderComponent();

            fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));
            fireEvent.mouseDown(screen.getAllByRole('combobox')[0]);
            fireEvent.click(within(screen.getByRole('listbox')).getByText('Luminus Vienna'));

            expect(screen.getByText('Page1 User')).toBeInTheDocument();
            expect(screen.queryByText('Page2 User')).not.toBeInTheDocument();
            expect(screen.queryByText('Page11 User')).not.toBeInTheDocument();
        });

        test('shows ten mobile cards per page and no table', async () => {
            setUsers(11);

            await withMobileFiltersViewport(() => {
                renderComponent();

                expect(screen.queryByRole('table')).not.toBeInTheDocument();
                expect(screen.getAllByText(/^Page\d+ User$/)).toHaveLength(10);
                expect(screen.getAllByRole('button', {name: /view details/i})).toHaveLength(10);

                fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));

                expect(screen.getAllByText(/^Page\d+ User$/)).toHaveLength(1);
                expect(screen.getByText('Page11 User')).toBeInTheDocument();
            });
        });

        test('keeps the desktop StaffTable with ten rows per page', () => {
            setUsers(11);
            renderComponent();

            expect(screen.getByRole('table')).toBeInTheDocument();
            expect(screen.queryByRole('button', {name: /view details/i})).not.toBeInTheDocument();
            expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(11);

            fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));

            expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(2);
        });
    });
```

- [ ] **Step 2: Run the Staff suite to verify it fails**

Run: `npx vitest run src/modules/staff/pages/__tests__/StaffPage.test.tsx -t 'pagination'`

Expected: FAIL overall. The `hides pagination at 10 or fewer users` test may pass, but the 11+ tests fail with `TestingLibraryElementError: Unable to find an accessible element with the given role "navigation" and name "Staff pagination"`. Pre-existing tests outside the `-t` filter are not run in this step.

If `EACCES` appears, run the same command prefixed with `docker exec -w /usr/src/app react_app ` and expect the same failing result.

- [ ] **Step 3: Verify the task diff only**

Run: `git diff --check`

Expected: no output and exit 0. Do not stage or commit; the RED state is intentional.

---

### Task 2: Staff pagination implementation (GREEN)

**Files:**
- Modify: `src/modules/staff/pages/StaffPage.tsx:3-13`, `:43-46`, `:78-86`, `:189-210`, `:216-217`, `:457-466`, `:511-524`, `:557-568`

**Interfaces:**
- Consumes: the RED tests from Task 1; existing `filteredStaff`, `StaffFiltersProps` callbacks `(_value: string) => void`, `(_role: StaffRole | '') => void`, and `(_venueId: string) => void`.
- Produces: `PAGE_SIZE`, `page`, `totalPages`, `safePage`, `pagedStaff`, `handleSearchChange`, `handleRoleFilterChange`, `handleVenueFilterChange` used only inside `StaffPage`; no exported symbol.

- [ ] **Step 1: Add the `Pagination` import and module constant**

Replace the existing MUI import block (lines 3-13) with this complete block:

```tsx
import {
    Box,
    Button,
    Container,
    IconButton,
    Pagination,
    Stack,
    SwipeableDrawer,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material';
```

Replace the no-op/function opening (lines 43-46) with this complete block:

```tsx
/** Stable no-op for the Drawer's required `onOpen` callback. */
function noopSheetOpen(): void {}

const PAGE_SIZE = 10;

function StaffPage(): React.JSX.Element {
```

- [ ] **Step 2: Add page-local state**

Replace the filter state block (lines 78-86) with this complete block:

```tsx
    // Search text — applied live as it is typed, shared by both filter instances
    const [searchQuery, setSearchQuery] = useState('');

    // Role and venue filters — applied immediately (no split)
    const [roleFilter, setRoleFilter] = useState<StaffRole | ''>('');
    const [venueFilter, setVenueFilter] = useState('');

    // Page-local presentation state. No URL/Redux state and no shared hook.
    const [page, setPage] = useState(1);

    // Mobile-only filter sheet — desktop/tablet keeps the header filter bar.
    const [filtersSheetOpen, setFiltersSheetOpen] = useState(false);
```

- [ ] **Step 3: Derive total pages, clamped page, and display slice**

Replace the `filteredStaff` memo (lines 189-210) with this complete block:

```tsx
    const filteredStaff = useMemo(() => {
        return staffMembers.filter((member) => {
            // Search text filter
            if (searchQuery.trim()) {
                const query = searchQuery.toLowerCase();
                const matchesSearch =
                    member.firstName.toLowerCase().includes(query) ||
                    member.lastName.toLowerCase().includes(query) ||
                    member.email.toLowerCase().includes(query);

                if (!matchesSearch) return false;
            }

            // Role filter
            if (roleFilter && member.role !== roleFilter) return false;

            // Venue filter
            return !(venueFilter && !member.venueIds.includes(venueFilter));


        });
    }, [searchQuery, roleFilter, venueFilter, staffMembers]);

    const totalPages = Math.max(1, Math.ceil(filteredStaff.length / PAGE_SIZE));

    // Clamp during render, not in an effect: a filter change that removes the
    // current page shows the last valid page immediately instead of flashing
    // an empty slice for one frame.
    const safePage = Math.min(page, totalPages);

    const pagedStaff = filteredStaff.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
```

- [ ] **Step 4: Add filter wrappers that reset the page**

Replace the two existing sheet callbacks (lines 216-217) with this complete block:

```tsx
    const openFiltersSheet = useCallback(() => setFiltersSheetOpen(true), []);
    const closeFiltersSheet = useCallback(() => setFiltersSheetOpen(false), []);

    const handleSearchChange = useCallback((nextValue: string) => {
        setSearchQuery(nextValue);
        setPage(1);
    }, []);

    const handleRoleFilterChange = useCallback((nextRole: StaffRole | '') => {
        setRoleFilter(nextRole);
        setPage(1);
    }, []);

    const handleVenueFilterChange = useCallback((nextVenue: string) => {
        setVenueFilter(nextVenue);
        setPage(1);
    }, []);
```

- [ ] **Step 5: Wire both `StaffFilters` mounts to the wrappers**

Replace the desktop mount (lines 457-466) with this complete block:

```tsx
                    <StaffFilters
                        searchValue={searchQuery}
                        onSearchChange={handleSearchChange}
                        roleFilter={roleFilter}
                        onRoleFilterChange={handleRoleFilterChange}
                        venueFilter={venueFilter}
                        onVenueFilterChange={handleVenueFilterChange}
                        venues={activeVenues}
                        onAddUser={canCreateStaff ? handleOpenDialog : undefined}
                    />
```

Replace the mobile sheet mount (lines 557-568) with this complete block:

```tsx
                            <StaffFilters
                                searchValue={searchQuery}
                                onSearchChange={handleSearchChange}
                                roleFilter={roleFilter}
                                onRoleFilterChange={handleRoleFilterChange}
                                venueFilter={venueFilter}
                                onVenueFilterChange={handleVenueFilterChange}
                                venues={activeVenues}
                                showAddUser={false}
                                sheetMode
                                onAddUser={undefined}
                            />
```

- [ ] **Step 6: Render the paged data and conditional Pagination**

Replace the data branch (lines 511-524) with this complete block:

```tsx
            {/* Data — cards on mobile, table on desktop/tablet — scrollable */}
            {!usersError && filteredStaff.length > 0 && (
                <PageScrollArea>
                    {isMobile ? (
                        <Stack spacing={1.5} sx={{mb: 2}}>
                            {pagedStaff.map((member) => (
                                <StaffCard key={member.id} member={member} onEdit={canUpdateStaff ? handleEditStaff : undefined} onViewDetails={handleViewDetails} />
                            ))}
                        </Stack>
                    ) : (
                        <StaffTable staff={pagedStaff} onEditStaff={canUpdateStaff ? handleEditStaff : undefined} onViewDetails={handleViewDetails} />
                    )}
                    {totalPages > 1 ? (
                        <Box sx={{display: 'flex', justifyContent: 'center', mt: 2}}>
                            <Pagination
                                size='small'
                                shape='rounded'
                                count={totalPages}
                                page={safePage}
                                onChange={(_event, newPage) => setPage(newPage)}
                                aria-label='Staff pagination'
                                sx={{
                                    '& .MuiPaginationItem-page, & .MuiPaginationItem-previousNext': {
                                        minWidth: {xs: 44, sm: 26},
                                        minHeight: {xs: 44, sm: 'auto'},
                                    },
                                }}
                            />
                        </Box>
                    ) : null}
                </PageScrollArea>
            )}
```

- [ ] **Step 7: Run the Staff suite to verify it passes**

Run: `npx vitest run src/modules/staff/pages/__tests__/StaffPage.test.tsx`

Expected: PASS — `Test Files  1 passed (1)` and every test in the file green, including all pre-existing tests and all ten new pagination tests.

If `EACCES` appears, run `docker exec -w /usr/src/app react_app npx vitest run src/modules/staff/pages/__tests__/StaffPage.test.tsx` and expect the same PASS result.

- [ ] **Step 8: Verify the task diff only**

Run: `git diff --check`

Expected: no output and exit 0. Do not stage or commit.

---

### Task 3: EventAllTables pagination tests (RED)

**Files:**
- Modify: `src/modules/tables/pages/__tests__/EventAllTablesPage.test.tsx:2` (add `within` to the existing RTL import)
- Modify: `src/modules/tables/pages/__tests__/EventAllTablesPage.test.tsx` (append inside the outer `describe('EventAllTablesPage', ...)`, before its final `});` at line 1882)

**Interfaces:**
- Consumes: existing module-scope `createMockTable`, `createMockReservation`, `clickStatCard`, `componentTree`, `renderComponent`, `setDefaultDataState` via `beforeEach`, mock hooks, and RTL queries.
- Produces: failing tests that lock the EventAllTables contract for Tasks 4 and 6; no production code change in this task.

- [ ] **Step 1: Add `within` to the RTL import**

Replace line 2 with this complete line:

```tsx
import {render, screen, fireEvent, waitFor, within} from '@testing-library/react';
```

- [ ] **Step 2: Append the complete pagination test block**

Insert immediately before the final `});` of `describe('EventAllTablesPage', ...)`:

```tsx

    // ── Pagination (10 table cards per page) ──

    describe('pagination', () => {
        function makeTables(count: number) {
            return Array.from({length: count}, (_, index) =>
                createMockTable(`table-p${index + 1}`, {
                    label: `Table ${String(index + 1).padStart(2, '0')}`,
                    status: 'free',
                    positionX: 100,
                    positionY: 100,
                    width: 80,
                    height: 80,
                    rotation: 0,
                })
            );
        }

        function setTables(count: number): void {
            mockUseTablesByFloorMap.mockReturnValue({
                data: makeTables(count),
                isLoading: false,
                isError: false,
                error: null,
                refetch: vi.fn(),
            });
        }

        function setGuestReservations(count: number): void {
            mockUseReservationsByEvent.mockReturnValue({
                data: Array.from({length: count}, (_, index) =>
                    createMockReservation({
                        id: `res-p${index + 1}`,
                        tableId: `table-p${index + 1}`,
                        guestId: index === 0 ? 'guest-1' : `guest-p${index + 1}`,
                        status: 'arrived',
                    })
                ),
                isLoading: false,
                isError: false,
                error: null,
            });
        }

        test('hides pagination at 10 or fewer tables', () => {
            setTables(10);
            renderComponent();

            expect(screen.queryByRole('navigation', {name: 'Event tables pagination'})).not.toBeInTheDocument();
            expect(screen.getByText('Table 01')).toBeInTheDocument();
            expect(screen.getByText('Table 10')).toBeInTheDocument();
            expect(screen.getAllByText(/^Table \d{2}$/)).toHaveLength(10);
            expect(screen.getByText('All Tables (10)')).toBeInTheDocument();
        });

        test('shows pagination at 11 tables and renders ten grid cards per page', () => {
            setTables(11);
            renderComponent();

            const pagination = screen.getByRole('navigation', {name: 'Event tables pagination'});
            expect(within(pagination).getByRole('button', {name: 'page 1'})).toHaveAttribute('aria-current', 'page');
            expect(screen.getAllByText(/^Table \d{2}$/)).toHaveLength(10);
            expect(screen.getByText('Table 10')).toBeInTheDocument();
            expect(screen.queryByText('Table 11')).not.toBeInTheDocument();
            expect(screen.getByText('All Tables (11)')).toBeInTheDocument();

            fireEvent.click(within(pagination).getByRole('button', {name: 'Go to page 2'}));

            expect(screen.getAllByText(/^Table \d{2}$/)).toHaveLength(1);
            expect(screen.getByText('Table 11')).toBeInTheDocument();
            expect(screen.queryByText('Table 01')).not.toBeInTheDocument();
        });

        test('renders ten cards per page in list view too', () => {
            setTables(11);
            renderComponent();

            fireEvent.click(screen.getByLabelText('list view'));

            expect(screen.getByLabelText('list view')).toHaveAttribute('aria-pressed', 'true');
            expect(screen.getAllByText(/^Table \d{2}$/)).toHaveLength(10);

            fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));

            expect(screen.getAllByText(/^Table \d{2}$/)).toHaveLength(1);
            expect(screen.getByText('Table 11')).toBeInTheDocument();
        });

        test('renders exactly ten cards on page 2 of twenty tables', () => {
            setTables(20);
            renderComponent();

            fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));

            const pagination = screen.getByRole('navigation', {name: 'Event tables pagination'});
            expect(within(pagination).getByRole('button', {name: 'page 2'})).toHaveAttribute('aria-current', 'page');
            expect(screen.getAllByText(/^Table \d{2}$/)).toHaveLength(10);
            expect(screen.queryByText('Table 10')).not.toBeInTheDocument();
            expect(screen.getByText('Table 11')).toBeInTheDocument();
            expect(screen.getByText('Table 20')).toBeInTheDocument();
            expect(screen.getByText('All Tables (20)')).toBeInTheDocument();
        });

        test('clamps a stale page into range during render when the table list shrinks', () => {
            setTables(25);
            const {rerender} = renderComponent();

            fireEvent.click(screen.getByRole('button', {name: 'Go to page 3'}));
            expect(screen.getByText('Table 21')).toBeInTheDocument();

            setTables(11);
            rerender(componentTree());

            expect(screen.getByText('Table 11')).toBeInTheDocument();
            expect(screen.queryByText('Table 21')).not.toBeInTheDocument();
            const pagination = screen.getByRole('navigation', {name: 'Event tables pagination'});
            expect(within(pagination).getByRole('button', {name: 'page 2'})).toHaveAttribute('aria-current', 'page');
        });

        test('resets to page 1 when guest search is typed and the clear adornment is clicked', () => {
            setTables(11);
            setGuestReservations(11);
            renderComponent();

            fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));

            const search = screen.getByPlaceholderText('Search guests...');
            fireEvent.change(search, {target: {value: 'John'}});

            expect(screen.getByText('Table 01')).toBeInTheDocument();
            expect(screen.queryByText('Table 11')).not.toBeInTheDocument();
            expect(screen.queryByRole('navigation', {name: 'Event tables pagination'})).not.toBeInTheDocument();

            fireEvent.click(screen.getByRole('button', {name: 'Clear search', hidden: true}));

            expect(search).toHaveValue('');
            expect(screen.getByText('Table 01')).toBeInTheDocument();
            expect(screen.queryByText('Table 11')).not.toBeInTheDocument();
            expect(screen.getByRole('navigation', {name: 'Event tables pagination'})).toBeInTheDocument();
        });

        test('resets to page 1 on stat-card filter clicks, including toggle-off', () => {
            setTables(12);
            renderComponent();

            fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));

            clickStatCard('Available');

            expect(screen.getByText('Table 01')).toBeInTheDocument();
            expect(screen.queryByText('Table 12')).not.toBeInTheDocument();

            fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));
            clickStatCard('Available');

            expect(screen.getByText('Table 01')).toBeInTheDocument();
            expect(screen.queryByText('Table 12')).not.toBeInTheDocument();
        });

        test('resets to page 1 when the grid/list view toggle changes', () => {
            setTables(12);
            renderComponent();

            fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));
            fireEvent.click(screen.getByLabelText('list view'));

            expect(screen.getByLabelText('list view')).toHaveAttribute('aria-pressed', 'true');
            expect(screen.getByText('Table 01')).toBeInTheDocument();
            expect(screen.queryByText('Table 12')).not.toBeInTheDocument();
        });

        test('keeps the current page across tab changes and no-op sort clicks', () => {
            setTables(12);
            renderComponent();

            fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));

            fireEvent.click(screen.getByText('Floor Plan'));
            expect(screen.queryByRole('navigation', {name: 'Event tables pagination'})).not.toBeInTheDocument();

            fireEvent.click(screen.getByText('Table List'));
            expect(screen.getByText('Table 11')).toBeInTheDocument();
            expect(screen.queryByText('Table 01')).not.toBeInTheDocument();

            fireEvent.click(screen.getByText('Sort by: Table Number'));
            fireEvent.click(screen.getByText('Capacity'));

            expect(screen.getByText('Table 11')).toBeInTheDocument();
            expect(screen.queryByText('Table 01')).not.toBeInTheDocument();
        });

        test('keeps the Floor Plan tab free of pagination', () => {
            setTables(11);
            renderComponent();

            fireEvent.click(screen.getByText('Floor Plan'));

            expect(screen.getByTestId('FloorCanvas')).toBeInTheDocument();
            expect(screen.queryByRole('navigation', {name: 'Event tables pagination'})).not.toBeInTheDocument();
        });
    });
```

- [ ] **Step 3: Run the EventAllTables suite to verify it fails**

Run: `npx vitest run src/modules/tables/pages/__tests__/EventAllTablesPage.test.tsx -t 'pagination'`

Expected: FAIL overall. The `hides pagination at 10 or fewer tables` and `keeps the Floor Plan tab free of pagination` tests may pass, but the 11+ tests fail with `TestingLibraryElementError: Unable to find an accessible element with the given role "navigation" and name "Event tables pagination"`.

If `EACCES` appears, run the same command prefixed with `docker exec -w /usr/src/app react_app ` and expect the same failing result.

- [ ] **Step 4: Verify the task diff only**

Run: `git diff --check`

Expected: no output and exit 0. Confirm the pre-existing three removed comments near line 1851 are still removed and untouched. Do not stage or commit; the RED state is intentional.

---

### Task 4: EventAllTables pagination implementation (GREEN)

**Files:**
- Modify: `src/modules/tables/pages/EventAllTablesPage.tsx:3-9`, `:51-56`, `:253-263`, `:483-516`, `:518-531`, `:715-782`, `:872-909`

**Interfaces:**
- Consumes: the RED tests from Task 3 and existing `filteredTables`, `tableStatusOverride`, `tableReservationMap`, `guestLookup`, `handleTableCardClick`.
- Produces: `PAGE_SIZE`, `page`, `totalPages`, `safePage`, `pagedTables`, `handleSearchChange`, `handleViewModeChange` used only inside `EventAllTablesPage`; the existing `handleFilterClick` gains `setPage(1)`; no exported symbol.

- [ ] **Step 1: Add the `Pagination` import and module constant**

Replace the MUI import block (lines 3-9) with this complete block:

```tsx
import {
    Box, Button, Container, Divider, IconButton, InputAdornment,
    Menu, MenuItem, Pagination, Stack, TextField,
    ToggleButton, ToggleButtonGroup, Typography,
    useMediaQuery, useTheme,
    type Theme,
} from '@mui/material';
```

Replace the `STATUS_ICONS` opening (lines 51-56) with this complete block:

```tsx

const PAGE_SIZE = 10;

const STATUS_ICONS = {
    table: TableBarOutlined,
    people: PeopleOutlined,
    calendar: CalendarMonthOutlined,
} as const;
```

- [ ] **Step 2: Add page-local state**

Replace the UI state block (lines 253-257) with this complete block:

```tsx
    // ── UI state ──
    const [activeFilter, setActiveFilter] = useState<string>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
    // Page-local presentation state for the Table List tab only.
    const [page, setPage] = useState(1);
    const [sortAnchorEl, setSortAnchorEl] = useState<HTMLElement | null>(null);
```

- [ ] **Step 3: Derive total pages, clamped page, and display slice**

Replace the `filteredTables` memo (lines 483-516) with this complete block:

```tsx
    // ── Filter + Sort — uses derived status from reservations, not table doc status ──
    const filteredTables = useMemo(() => {
        if (!tables) return [];
        let result = [...tables];

        result = result.filter(t => {
            const derived = tableStatusOverride[t.id];

            if (activeFilter === 'all') return true;

            if (activeFilter === 'available') return !derived;

            if (activeFilter === 'reserved') return derived === 'reserved';

            if (activeFilter === 'occupied') return derived === 'occupied';

            return false;
        });

        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            result = result.filter(table => {
                const res = tableReservationMap.get(table.id);

                if (!res) return false;

                const guestName = guestLookup.get(res.guestId) ?? 'Unknown';

                return guestName.toLowerCase().includes(q);
            });
        }

        return result.sort((a, b) => a.label.localeCompare(b.label, undefined, {numeric: true}));
    }, [tables, activeFilter, searchQuery, tableStatusOverride, tableReservationMap, guestLookup]);

    const totalPages = Math.max(1, Math.ceil(filteredTables.length / PAGE_SIZE));

    // Clamp during render, not in an effect: the previous page's cards must not
    // flash empty when a filter/search change removes the current page.
    const safePage = Math.min(page, totalPages);

    const pagedTables = filteredTables.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
```

- [ ] **Step 4: Add page-reset wrappers and update the stat filter handler**

Replace the handlers block (lines 518-531) with this complete block:

```tsx
    // ── Handlers ──
    const handleBack = useCallback(() => navigate('/operations/tables'), [navigate]);

    const handleSearchChange = useCallback((nextValue: string) => {
        setSearchQuery(nextValue);
        setPage(1);
    }, []);

    const handleFilterClick = useCallback((filter: string) => {
        setActiveFilter(prev => prev === filter ? 'all' : filter);
        setPage(1);
    }, []);

    const handleViewModeChange = useCallback((_event: React.MouseEvent<HTMLElement>, val: 'grid' | 'list' | null) => {
        if (val) {
            setViewMode(val);
            setPage(1);
        }
    }, []);

    const handleSortClick = useCallback((e: React.MouseEvent<HTMLElement>) => {
        setSortAnchorEl(e.currentTarget);
    }, []);

    const handleSortClose = useCallback(() => {
        setSortAnchorEl(null);
    }, []);
```

- [ ] **Step 5: Rewire the guest search field and view toggle**

Replace the search/toolbar block (lines 715-782) with this complete block:

```tsx
                            {/* Search & Toolbar */}
                            <Box sx={{display: 'flex', alignItems: 'center', gap: 1.5, mb: 2.5}}>
                                <TextField
                                    fullWidth
                                    size='small'
                                    placeholder='Search guests...'
                                    value={searchQuery}
                                    onChange={(e) => handleSearchChange(e.target.value)}
                                    sx={(theme: Theme) => ({
                                        '& .MuiOutlinedInput-root': {
                                            height: {xs: '44px', md: '42px'},
                                            borderRadius: '14px',
                                            backgroundColor: theme.palette.backgroundInput,
                                            '& fieldset': {borderColor: theme.palette.borderPrimary},
                                            '&:hover fieldset': {borderColor: theme.palette.borderLight},
                                            '&.Mui-focused fieldset': {borderColor: theme.palette.borderFocus},
                                        },
                                        '& .MuiInputBase-input': {
                                            color: theme.palette.text.primary,
                                            fontSize: '14px',
                                            '&::placeholder': {color: theme.palette.textMuted, opacity: 1},
                                        },
                                        '& input:-webkit-autofill': {
                                            WebkitBoxShadow: `0 0 0 30px ${theme.palette.backgroundInput} inset !important`,
                                            WebkitTextFillColor: `${theme.palette.text.primary} !important`,
                                        },
                                    })}
                                    slotProps={{
                                        input: {
                                            startAdornment: (
                                                <InputAdornment position='start'>
                                                    <SearchRounded sx={(theme: Theme) => ({fontSize: '18px', color: theme.palette.textMuted, mr: 1.5})} />
                                                </InputAdornment>
                                            ),
                                            endAdornment: renderClearSearchAdornment(searchQuery, handleSearchChange, theme),
                                        },
                                    }}
                                />
                                {/* View switch */}
                                <ToggleButtonGroup
                                    value={viewMode}
                                    exclusive
                                    onChange={handleViewModeChange}
                                    size='small'
                                    sx={{
                                        '& .MuiToggleButton-root': {
                                            border: '1px solid', borderColor: 'borderPrimary',
                                            bgcolor: 'backgroundSurface',
                                            color: 'text.disabled',
                                            px: 1.25, py: 0.8,
                                            borderRadius: '8px !important',
                                            '&.Mui-selected': {
                                                bgcolor: '#5B8CFF',
                                                color: '#fff',
                                                '&:hover': {bgcolor: '#4A7AE8'},
                                            },
                                            '&:hover': {bgcolor: 'rgba(255,255,255,0.04)'},
                                            '&:not(:first-of-type)': {ml: 0.5},
                                        },
                                    }}
                                >
                                    <ToggleButton value='grid' aria-label='grid view'>
                                        <GridViewOutlined sx={{fontSize: 18}} />
                                    </ToggleButton>
                                    <ToggleButton value='list' aria-label='list view'>
                                        <ViewListOutlined sx={{fontSize: 18}} />
                                    </ToggleButton>
                                </ToggleButtonGroup>
                            </Box>
```

- [ ] **Step 6: Render the paged cards and conditional Pagination**

Replace the Tables Section fragment (lines 872-909) with this complete block:

```tsx
                            {/* Tables Section — Cards only */}
                            {hasFloorMap && tables && tables.length > 0 && (
                                <>
                                    {filteredTables.length === 0 ? (
                                        <Box sx={{textAlign: 'center', py: 8}}>
                                            <TableBarOutlined sx={{fontSize: 48, color: 'text.disabled', opacity: 0.4, mb: 1}} />
                                            <Typography variant='h6' sx={{color: 'text.secondary', mb: 0.5}}>
                                                {tables.length === 0 ? 'No tables found' : 'No tables match the filter'}
                                            </Typography>
                                            <Typography variant='body2' sx={{color: 'text.disabled'}}>
                                                {tables.length === 0
                                                    ? 'Add tables to the floor map first.'
                                                    : 'Try adjusting the search or tab filter.'}
                                            </Typography>
                                        </Box>
                                    ) : viewMode === 'grid' ? (
                                        <Box sx={{display: 'grid', gridTemplateColumns: {xs: '1fr', sm: '1fr 1fr'}, gap: 1.5, mt: 0.375}}>
                                            {pagedTables.map(table => {
                                                const res = tableReservationMap.get(table.id);

                                                return (
                                                    <TableCard key={table.id} table={table} eventId={eventId} floorMapSnapshotId={floorMapSnapshotId} showMenu={false} onCardClick={handleTableCardClick} statusOverride={tableStatusOverride[table.id]} reservation={res} guestName={res ? guestLookup.get(res.guestId) : undefined} />
                                                );
                                            })}
                                        </Box>
                                    ) : (
                                        <Stack spacing={1.5} sx={{mt: 0.375}}>
                                            {pagedTables.map(table => {
                                                const res = tableReservationMap.get(table.id);

                                                return (
                                                    <TableCard key={table.id} table={table} eventId={eventId} floorMapSnapshotId={floorMapSnapshotId} showMenu={false} onCardClick={handleTableCardClick} statusOverride={tableStatusOverride[table.id]} reservation={res} guestName={res ? guestLookup.get(res.guestId) : undefined} />
                                                );
                                            })}
                                        </Stack>
                                    )}
                                    {totalPages > 1 ? (
                                        <Box sx={{display: 'flex', justifyContent: 'center', mt: 2}}>
                                            <Pagination
                                                size='small'
                                                shape='rounded'
                                                count={totalPages}
                                                page={safePage}
                                                onChange={(_event, newPage) => setPage(newPage)}
                                                aria-label='Event tables pagination'
                                                sx={{
                                                    '& .MuiPaginationItem-page, & .MuiPaginationItem-previousNext': {
                                                        minWidth: {xs: 44, sm: 26},
                                                        minHeight: {xs: 44, sm: 'auto'},
                                                    },
                                                }}
                                            />
                                        </Box>
                                    ) : null}
                                </>
                            )}
```

- [ ] **Step 7: Run the EventAllTables suite to verify it passes**

Run: `npx vitest run src/modules/tables/pages/__tests__/EventAllTablesPage.test.tsx`

Expected: PASS — `Test Files  1 passed (1)` and every test in the file green, including all pre-existing tests and all ten new pagination tests.

If `EACCES` appears, run `docker exec -w /usr/src/app react_app npx vitest run src/modules/tables/pages/__tests__/EventAllTablesPage.test.tsx` and expect the same PASS result.

- [ ] **Step 8: Verify the task diff only**

Run: `git diff --check`

Expected: no output and exit 0. Do not stage or commit.

---

### Task 5: Additive page documentation

**Files:**
- Modify: `docs/pages/staff.md` (header note, Layout section, States, Edge Cases)
- Modify: `docs/pages/tables.md` (header note, EventAllTablesPage "Tabs and controls", States)

**Interfaces:**
- Consumes: the completed behavior from Tasks 2 and 4.
- Produces: docs that match the implemented contract without changing any pre-existing sentence or unrelated doc.

- [ ] **Step 1: Add the Staff pagination note to the header**

Append this exact line after the existing `2026-11-29 additive check: the one shared ...` header line in `docs/pages/staff.md`:

```markdown
> 2026-11-29 additive check: both staff views now paginate at 10 users per page with a centered, labeled `Staff pagination`
> control; the header count still reports all users, and search/clear/role/venue changes return to page 1.
```

- [ ] **Step 2: Add the Staff pagination section**

Insert this exact section in `docs/pages/staff.md` after the `### Mobile Cards (StaffCard) — Mobile (<600px)` section and before `### Dialogs`:

```markdown
### Pagination — Both Viewports (10 per page)

- `StaffPage` owns one page-local `useState(1)` and a module-level `PAGE_SIZE = 10`; there is no shared pagination component, hook, Redux state, or URL state.
- `totalPages = Math.max(1, Math.ceil(filteredStaff.length / PAGE_SIZE))` and `safePage = Math.min(page, totalPages)` are computed during render. The render-time clamp prevents an empty-slice flash when a filter shrinks the list across a page boundary; no effect changes the page.
- Only the display slice `(safePage - 1) * 10` → `safePage * 10` of `filteredStaff` is rendered. Mobile gets 10 `StaffCard`s, sm+ keeps the unchanged `StaffTable` with 10 rows — no table-to-card conversion.
- The centered control appears only when `totalPages > 1`, inside the existing `PageScrollArea` after the card stack/table. It is a 1-based MUI `Pagination` (`size='small'`, `shape='rounded'`) with `aria-label='Staff pagination'` and no new test id.
- Its responsive `sx` sets `minWidth: {xs: 44, sm: 26}` and `minHeight: {xs: 44, sm: 'auto'}` only on `.MuiPaginationItem-page` and `.MuiPaginationItem-previousNext`; ellipsis and all color/height/padding/margin/borderRadius rules stay untouched.
- Typing or clearing search in either `StaffFilters` mount, changing Role, or changing Venue calls a page-local wrapper that also sets page 1. Opening or closing the create/edit dialog does not reset the page.
- The header helper remains `Manage users - N user(s)` using `staffMembers.length` (not the paged length).
```

Append these exact bullets inside `## States` after the existing `With data` bullet:

```markdown
- **Paginated (11+ users):** 10 cards/rows per page with a centered `Staff pagination` control; at 10 or fewer users no pagination renders.
- **Page clamped during render:** a filter change that removes the current page immediately shows the last valid page, with no empty intermediate frame.
```

Append this exact bullet inside `## Edge Cases` after the `Search empty after filter` bullet:

```markdown
- **Page + filters:** search, clear search, role, and venue changes reset to page 1; dialog open/close leaves the page untouched.
```

- [ ] **Step 3: Add the EventAllTables pagination note to the header**

Append this exact line after the existing `2026-11-29 additive check: the two responsive Tables fields ...` header line in `docs/pages/tables.md`:

```markdown
> 2026-11-29 additive check: the Table List tab paginates `TableCard`s at 10 per page in both grid and list modes with a
> centered `Event tables pagination` control; the Floor Plan tab, counts, search, stat filters, and sort stay unchanged.
```

- [ ] **Step 4: Add the EventAllTables pagination section**

Insert this exact section in `docs/pages/tables.md` after the sort-menu paragraph in `### Tabs and controls` and before `Clicking a table card switches to the Floor Plan tab...`:

```markdown
### Pagination (Table List tab)

- `EventAllTablesPage` owns one page-local `useState(1)` and a module-level `PAGE_SIZE = 10`; no shared component, hook, Redux state, or URL state is used.
- `totalPages = Math.max(1, Math.ceil(filteredTables.length / PAGE_SIZE))` and `safePage = Math.min(page, totalPages)` are calculated during render. The render-time clamp avoids an empty-slice flash when a filter/search change shrinks the collection across a page boundary.
- Both grid and list modes map only the display slice `(safePage - 1) * 10` → `safePage * 10` of `filteredTables` to `TableCard`s. The control sits inside the existing Table List scroll `Container`, after the grid/list branch; it appears only when `totalPages > 1`.
- The control is a 1-based MUI `Pagination` (`size='small'`, `shape='rounded'`) with `aria-label='Event tables pagination'` and no new test id. Its responsive `sx` sets `minWidth: {xs: 44, sm: 26}` and `minHeight: {xs: 44, sm: 'auto'}` only on `.MuiPaginationItem-page` and `.MuiPaginationItem-previousNext`; ellipsis and all color/height/padding/margin/borderRadius rules stay untouched.
- Guest search typing and the `Clear search` adornment, stat-card clicks (including toggling a filter off), and the grid/list view toggle reset page 1. Tab changes and the sort menu's no-op options do not reset it.
- `All Tables (N)` continues to use `filteredTables.length`, not the paged length. The Floor Plan tab is untouched and renders no pagination.
```

Append this exact bullet inside `### States` after the `No tables / no filter matches` bullet:

```markdown
- **Paginated list (11+ matching tables):** 10 cards per page in either view mode with a centered `Event tables pagination` control; at 10 or fewer matches no pagination renders, and the Floor Plan tab never shows it.
```

- [ ] **Step 5: Check docs drift**

Run: `npm run docs:drift`

Expected: PASS — exit 0 with no drift reported for `docs/pages/staff.md` or `docs/pages/tables.md`, and no unrelated doc changed.

- [ ] **Step 6: Verify the task diff only**

Run: `git diff --check`

Expected: no output and exit 0. Do not stage or commit.

---

### Task 6: Full verification and handoff (no commit)

**Files:**
- Read only: the six files changed by Tasks 1–5 and the two pre-authored spec/plan artifacts. Do not edit unrelated baseline work.

**Interfaces:**
- Consumes: completed Staff and EventAllTables implementations, their tests, and the two updated page docs.
- Produces: a verification record with green gates, a `CLEARED` docs-sync report, and an uncommitted working tree.

- [ ] **Step 1: Run both targeted suites in one command**

Run: `npx vitest run src/modules/staff/pages/__tests__/StaffPage.test.tsx src/modules/tables/pages/__tests__/EventAllTablesPage.test.tsx`

Expected: PASS — `Test Files  2 passed (2)` and all tests green, including every pre-existing test and every new pagination test.

If `EACCES` appears, run `docker exec -w /usr/src/app react_app npx vitest run src/modules/staff/pages/__tests__/StaffPage.test.tsx src/modules/tables/pages/__tests__/EventAllTablesPage.test.tsx` and expect the same PASS result.

- [ ] **Step 2: Verify ≥90% coverage on both changed sources**

Run: `npx vitest run src/modules/staff/pages/__tests__/StaffPage.test.tsx src/modules/tables/pages/__tests__/EventAllTablesPage.test.tsx --coverage --coverage.include=src/modules/staff/pages/StaffPage.tsx --coverage.include=src/modules/tables/pages/EventAllTablesPage.tsx --coverage.reporter=text --coverage.thresholds.lines=90 --coverage.thresholds.functions=90 --coverage.thresholds.branches=90 --coverage.thresholds.statements=90`

Expected: PASS — the text table shows both `StaffPage.tsx` and `EventAllTablesPage.tsx` at or above 90% for Lines, Functions, Branches, and Statements, and the threshold check exits 0.

If `EACCES` appears, run the same command prefixed with `docker exec -w /usr/src/app react_app ` and expect the same PASS result.

- [ ] **Step 3: Run lint, production typecheck, and docs drift**

Run: `npm run lint`

Expected: PASS — no ESLint errors or warnings (`--max-warnings 0`).

Run: `npm run typecheck:prod`

Expected: PASS — `tsc -p tsconfig.json --noEmit` exits 0 with no diagnostics.

Run: `npm run docs:drift`

Expected: PASS — exit 0 with no drift in the two edited page docs.

- [ ] **Step 4: Run the mandatory Docs-Sync gate**

Invoke the `syncing-docs-to-diff` skill against the complete implementation diff (two page sources, two owning test files, two page docs). Apply only doc updates the diff requires and that stay inside the two allowed page docs. Re-run the gate after any fix.

Expected: the gate report is `CLEARED`. Do not hand off to reviewer/tester/validator while it is anything else.

- [ ] **Step 5: Hand off to reviewer, tester, and validator**

Follow `.ai/orchestration/execution-flow.md`: reviewer checks the diff against the spec's 11 acceptance criteria, tester confirms the targeted suite and coverage evidence, validator confirms all gates and the `CLEARED` docs-sync report. Any remediation reruns Task 6 Steps 1–4 and the docs-sync gate before completion.

Expected: reviewer, tester, and validator records reference this spec/plan and the `CLEARED` report; no source/test/doc outside the six-file list is changed.

- [ ] **Step 6: Final diff verification — committing is forbidden**

Run: `git diff --check`

Expected: no output and exit 0.

Run: `git status --short --untracked-files=all`

Expected: only the six implementation files appear as modified beyond the pre-existing uncommitted baseline, plus the two pre-authored spec/plan artifacts; no staged entries appear. **Committing and pushing are forbidden** — do not run `git add`, `git commit`, `git push`, `git reset`, or `git stash`. All commits are left to the external process.

---

## Self-Review

**1. Spec coverage:** every spec requirement maps to a task — §1 request → Tasks 1–5; §2 scope/out-of-scope → Global Constraints and Task 6 Step 5; §3 baseline evidence → task file/line references and RED fixtures; §4.1 state/derivation → Tasks 2 Steps 1–3 and 4 Steps 1–3; §4.2 markup/sx/aria → Tasks 2 Step 6 and 4 Step 6; §4.3 Staff behavior/resets → Tasks 1–2; §4.4 Event behavior/resets → Tasks 3–4; §5 file map → File Structure and all tasks; §6 data flow → Tasks 2–4 wrappers and derived values; §7 a11y/responsive → Global Constraints and Pagination blocks; §8 tests/coverage → Tasks 1, 3, and 6 Steps 1–2; §9 docs → Task 5 and docs-sync gate; §10 risks → Global Constraints and test assertions; §11 acceptance criteria → every task; §12 verification → Task 6. **Spec coverage gaps: none.**

**2. Placeholder scan:** no `TBD`, `TODO`, "implement later", "fill in details", "add appropriate error handling", "write tests for the above", or "similar to Task N" appears. Every code-modifying step includes complete code, every test step includes actual test code, and every verification step has an exact command and expected output. Each template commit step was replaced by `git diff --check` plus the explicit no-commit rule. **Placeholder findings: none.**

**3. Type consistency:** `PAGE_SIZE`, `page`, `totalPages`, `safePage`, `pagedStaff`, `handleSearchChange`, `handleRoleFilterChange`, and `handleVenueFilterChange` are defined once in Task 2 and used only in that page; `PAGE_SIZE`, `page`, `totalPages`, `safePage`, `pagedTables`, `handleSearchChange`, `handleViewModeChange`, and the extended `handleFilterClick` are defined once in Task 4 and used only in that page. Wrapper signatures match `StaffFiltersProps` (`(value: string) => void`, `(role: StaffRole | '') => void`, `(venueId: string) => void`), `renderClearSearchAdornment(value, onChange, theme)`, and MUI `ToggleButtonGroup.onChange(event, value)`. Aria labels stay `Staff pagination` / `Event tables pagination`; no new test id, prop, or exported type is introduced. **Type inconsistencies: none.**

Authoring-only note: this spec and plan were written without running any test, lint, typecheck, or docs command, and without staging, committing, pushing, resetting, or stashing. Test results described in Expected lines are targets for the implementing agent, not claims of execution.
