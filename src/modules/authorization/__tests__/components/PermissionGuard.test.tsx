import React from 'react';
import {act, render, screen} from '@testing-library/react';
import {Provider} from 'react-redux';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import PermissionGuard from '@modules/authorization/components/PermissionGuard';
import {login, logout, setAuthInitialized} from '@redux/authentication/AuthenticationSlice';
import {store} from '@redux/store';
import {createDenyAllGate, createPermissionGate} from '@/testing/permissionGate';
import {PermissionAction} from '@/utils/permission';
import type {PermissionExpression} from '@/utils/permission';
import type {PermissionGuardProps} from '@modules/authorization/types';

const mockUsePermissionGate = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/permissions.hooks', () => ({
    usePermissionGate: mockUsePermissionGate,
}));

function renderGuard(props: PermissionGuardProps, initialEntries: string[] = ['/protected']) {
    return render(
        <Provider store={store}>
            <MemoryRouter initialEntries={initialEntries}>
                <Routes>
                    <Route element={<PermissionGuard {...props} />}>
                        <Route path='/protected' element={<div>Protected Content</div>} />
                    </Route>
                    <Route path='/' element={<div>Sign In Page</div>} />
                    <Route path='/fallback' element={<div>Fallback Page</div>} />
                    <Route path='/previous' element={<div>Previous Page</div>} />
                    <Route path='/dashboard' element={<div>Dashboard Page</div>} />
                </Routes>
            </MemoryRouter>
        </Provider>
    );
}

/** A gate that has resolved and allows everything. */
const allowAllGate = createPermissionGate;

function signIn(): void {
    act(() => {
        store.dispatch(login({uid: 'user-1', email: 'a@b.com', name: 'Alex'}));
    });
}

describe('PermissionGuard', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUsePermissionGate.mockReturnValue(allowAllGate());
        // Default: authenticated + auth-initialized, so each test isolates one row.
        signIn();
    });

    afterEach(() => {
        // act-wrapped: the mounted guard is still subscribed until RTL cleanup runs
        act(() => {
            store.dispatch(logout());
        });
    });

    test('opens a page for the main owner to nobody else, not even to a second owner', () => {
        mockUsePermissionGate.mockReturnValue(allowAllGate({isBypass: true, isMainOwner: true, userRole: 'venue_owner'}));
        const {unmount} = renderGuard({mainOwnerOnly: true});
        expect(screen.getByText('Protected Content')).toBeInTheDocument();
        unmount();

        mockUsePermissionGate.mockReturnValue(allowAllGate({isBypass: true, userRole: 'venue_owner'}));
        renderGuard({mainOwnerOnly: true});
        expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
        expect(screen.getByText('No access')).toBeInTheDocument();
    });

    // ── Row 1: auth not initialized ──

    test('shows a loader and nothing of the page while auth has not initialized', () => {
        act(() => {
            store.dispatch(setAuthInitialized(false));
        });

        const {container} = renderGuard({resource: 'venues'});

        // Neither the page nor a redirect flashes before the Firebase auth listener has answered.
        expect(screen.getByRole('progressbar', {name: 'Loading'})).toBeInTheDocument();
        expect(container).toHaveTextContent('');
    });

    // ── Row 2: unauthenticated ──

    test('redirects an unauthenticated visitor to the sign-in page', () => {
        act(() => {
            store.dispatch(logout());
        });

        renderGuard({resource: 'venues'});

        expect(screen.getByText('Sign In Page')).toBeInTheDocument();
        expect(screen.queryByText(/Protected Content/)).not.toBeInTheDocument();
    });

    // ── Row 3: misuse (no gate supplied) ──

    test('renders nothing and logs a DEV error when neither resource nor capability is given', () => {
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

        const {container} = renderGuard({});

        expect(container).toBeEmptyDOMElement();
        expect(consoleError).toHaveBeenCalledWith(expect.stringContaining('PermissionGuard'));

        consoleError.mockRestore();
    });

    // ── Row 4: gate not ready ──

    test('renders a loading spinner while the permission gate resolves', () => {
        mockUsePermissionGate.mockReturnValue(allowAllGate({isReady: false}));

        renderGuard({resource: 'venues'});

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByText(/Protected Content/)).not.toBeInTheDocument();
    });

    // Condition-order pin: the not-ready check must run BEFORE evaluation, or a
    // user whose role is still resolving would be flashed a no-access answer.
    test('a not-ready gate short-circuits before evaluating the permission', () => {
        const can = vi.fn(() => true);
        mockUsePermissionGate.mockReturnValue(allowAllGate({isReady: false, can}));

        renderGuard({resource: 'venues', action: 1});

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    // ── Row 4b: the gate settled on a FAILED read (FIX-1) ──

    // Without this row a denied/missing profile read left the visitor on a
    // spinner for the whole session, because the profile query can never
    // produce data again once it has errored.
    test('renders a retryable error state when the gate settled with a failed read', () => {
        mockUsePermissionGate.mockReturnValue(allowAllGate({isError: true}));

        renderGuard({resource: 'venues'});

        expect(screen.getByText('Could not load your permissions')).toBeInTheDocument();
        expect(screen.queryByText(/Protected Content/)).not.toBeInTheDocument();
        expect(screen.getByRole('button', {name: /retry/i})).toBeInTheDocument();
    });

    test('the load-error Retry action re-runs the failed read', () => {
        const retry = vi.fn();
        mockUsePermissionGate.mockReturnValue(allowAllGate({isError: true, retry}));

        renderGuard({resource: 'venues'});

        act(() => {
            screen.getByRole('button', {name: /retry/i}).click();
        });

        expect(retry).toHaveBeenCalledTimes(1);
    });

    // Condition-order pin: the error row must sit AFTER the not-ready row, or a
    // query that errors before the gate is ready would flash an error.
    test('a not-ready gate wins over the error row', () => {
        mockUsePermissionGate.mockReturnValue(allowAllGate({isReady: false, isError: true}));

        renderGuard({resource: 'venues'});

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByText('Could not load your permissions')).not.toBeInTheDocument();
    });

    // Fail-closed: even a `can` that returns true must not render the outlet.
    test('a load error never renders the protected content, even if can() would allow', () => {
        mockUsePermissionGate.mockReturnValue(allowAllGate({isError: true, can: () => true}));

        renderGuard({resource: 'venues', action: 8});

        expect(screen.queryByText(/Protected Content/)).not.toBeInTheDocument();
    });

    // The load-error row must also win over `redirectTo`, otherwise a transient
    // read failure would bounce the user to a fallback page instead of letting
    // them retry.
    test('a load error does not redirect', () => {
        mockUsePermissionGate.mockReturnValue(allowAllGate({isError: true, can: () => false}));

        renderGuard({resource: 'venues', redirectTo: '/fallback'});

        expect(screen.getByText('Could not load your permissions')).toBeInTheDocument();
        expect(screen.queryByText('Fallback Page')).not.toBeInTheDocument();
    });

    // ── Row 5: allowed ──

    test('renders the outlet when the CRUD bit is granted', () => {
        const can = vi.fn(() => true);
        mockUsePermissionGate.mockReturnValue(allowAllGate({can}));

        renderGuard({resource: 'venues', action: 2});

        expect(screen.getByText('Protected Content')).toBeInTheDocument();
        expect(can).toHaveBeenCalledWith('venues', 2);
    });

    test('defaults the action to READ when only a resource is given', () => {
        const can = vi.fn(() => true);
        mockUsePermissionGate.mockReturnValue(allowAllGate({can}));

        renderGuard({resource: 'events'});

        expect(can).toHaveBeenCalledWith('events', 1);
    });

    test('renders the outlet when the capability flag is granted', () => {
        const hasCapability = vi.fn(() => true);
        const can = vi.fn(() => true);
        mockUsePermissionGate.mockReturnValue(allowAllGate({hasCapability, can}));

        renderGuard({capability: 'dashboard.view'});

        expect(screen.getByText('Protected Content')).toBeInTheDocument();
        expect(hasCapability).toHaveBeenCalledWith('dashboard.view');
        // Capability mode must not consult the CRUD evaluator.
        expect(can).not.toHaveBeenCalled();
    });

    // ── Row 6: denied + redirectTo ──

    test('redirects to redirectTo when the permission is denied', () => {
        mockUsePermissionGate.mockReturnValue(allowAllGate({can: () => false}));

        renderGuard({resource: 'staff', redirectTo: '/fallback'});

        expect(screen.getByText('Fallback Page')).toBeInTheDocument();
        expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
    });

    test('a denied capability also honours redirectTo', () => {
        mockUsePermissionGate.mockReturnValue(allowAllGate({hasCapability: () => false}));

        renderGuard({capability: 'roles.manage', redirectTo: '/fallback'});

        expect(screen.getByText('Fallback Page')).toBeInTheDocument();
    });

    // ── Row 7: denied without redirectTo ──

    test('renders the inline no-access state when denied without a redirect target', () => {
        mockUsePermissionGate.mockReturnValue(allowAllGate({can: () => false}));

        renderGuard({resource: 'venues'});

        expect(screen.getByText('No access')).toBeInTheDocument();
        expect(
            screen.getByText('You do not have permission to view this area. Ask an administrator if you need access.')
        ).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Go to dashboard'})).toBeInTheDocument();
        // The technical-details collapse stays hidden (no error is passed in).
        expect(screen.queryByText('Show Technical Details')).not.toBeInTheDocument();
    });

    test('the no-access action navigates to the dashboard', () => {
        mockUsePermissionGate.mockReturnValue(allowAllGate({can: () => false}));

        renderGuard({resource: 'venues'}, ['/previous', '/protected']);

        act(() => {
            screen.getByRole('button', {name: 'Go to dashboard'}).click();
        });

        expect(screen.getByText('Dashboard Page')).toBeInTheDocument();
        expect(screen.queryByText('Previous Page')).not.toBeInTheDocument();
        expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
    });

    test('renders the inline no-access state for a denied capability', () => {
        mockUsePermissionGate.mockReturnValue(allowAllGate({hasCapability: () => false}));

        renderGuard({capability: 'activityLogs.view'});

        expect(screen.getByText('No access')).toBeInTheDocument();
    });

    // ── Bypass roles flow through unchanged ──

    test('a bypass user passes every gate', () => {
        mockUsePermissionGate.mockReturnValue(allowAllGate({isBypass: true}));

        renderGuard({resource: 'venues', action: 8});

        expect(screen.getByText('Protected Content')).toBeInTheDocument();
    });

    // ── Role allow-list (FIX-4) ──
    //
    // The Firestore rules authorize role-document writes by the `users.role`
    // ENUM (`roleIn(['venue_owner','manager'])`), not by a capability flag. A
    // route gated on `roles.manage` alone can therefore hand a staff member a
    // role-admin surface whose every write the rules refuse. The `roles`
    // allow-list narrows the app to exactly the levels the rules accept.

    test('a granted capability on an allow-listed role renders the outlet', () => {
        mockUsePermissionGate.mockReturnValue(allowAllGate({userRole: 'manager'}));

        renderGuard({capability: 'roles.manage', roles: ['manager']});

        expect(screen.getByText('Protected Content')).toBeInTheDocument();
    });

    test('a granted capability on a role OUTSIDE the allow-list denies', () => {
        // The staff role can carry `roles.manage` in its own capabilities map
        // while the rules still refuse its role-document writes.
        mockUsePermissionGate.mockReturnValue(allowAllGate({userRole: 'staff'}));

        renderGuard({capability: 'roles.manage', roles: ['manager']});

        expect(screen.getByText('No access')).toBeInTheDocument();
        expect(screen.queryByText(/Protected Content/)).not.toBeInTheDocument();
    });

    test('a missing userRole denies when an allow-list is set (fail closed)', () => {
        mockUsePermissionGate.mockReturnValue(allowAllGate({userRole: null}));

        renderGuard({capability: 'roles.manage', roles: ['manager']});

        expect(screen.getByText('No access')).toBeInTheDocument();
    });

    test('a bypass user passes the allow-list regardless of the reported level', () => {
        // Bypass levels are org administrators; `userRole` can be null while a
        // bypass user is being resolved, and the allow-list must not lock them
        // out of their own admin routes.
        mockUsePermissionGate.mockReturnValue(
            allowAllGate({isBypass: true, userRole: null})
        );

        renderGuard({capability: 'roles.manage', roles: ['manager']});

        expect(screen.getByText('Protected Content')).toBeInTheDocument();
    });

    test('the allow-list ANDs with the permission — a role in the list still needs the bit', () => {
        mockUsePermissionGate.mockReturnValue(
            allowAllGate({userRole: 'manager', can: () => false})
        );

        renderGuard({resource: 'staff', roles: ['manager']});

        expect(screen.getByText('No access')).toBeInTheDocument();
    });

    test('an out-of-list role honours redirectTo', () => {
        mockUsePermissionGate.mockReturnValue(allowAllGate({userRole: 'hostess'}));

        renderGuard({capability: 'roles.manage', roles: ['manager'], redirectTo: '/fallback'});

        expect(screen.getByText('Fallback Page')).toBeInTheDocument();
    });

    test('omitting roles leaves the allow-list unset (existing gates unaffected)', () => {
        mockUsePermissionGate.mockReturnValue(allowAllGate({userRole: 'staff'}));

        renderGuard({capability: 'dashboard.view'});

        expect(screen.getByText('Protected Content')).toBeInTheDocument();
    });

    // ── The OR expression (`any`) ──
    //
    // The `/venues` route gate is the headline user of `any`, and the drawer's
    // Venues entry is built from the same expression — so the OR semantics carry
    // a whole page's access. Each row below is a distinct branch of the
    // `hasAnyGate` evaluation in `PermissionGuard`.

    describe('OR expression (any) — no live route / generic', () => {
        // Generic OR expression (no current production route uses `any`; /venues is READ-only now).
        // Keeps OR-mechanism coverage: CRUD-satisfied, capability-satisfied, allow-list AND,
        // neither denied, empty array denies, mixing with single gate fail-closed.
        const OR_GATE: PermissionExpression[] = [
            {resource: 'venues', action: PermissionAction.READ},
            {capability: 'roles.manage'},
        ];

        test('a satisfied CRUD entry opens the outlet', () => {
            const can = vi.fn((resource: string, action: number) => resource === 'venues' && action === PermissionAction.READ);
            mockUsePermissionGate.mockReturnValue(allowAllGate({can, hasCapability: () => false}));

            renderGuard({any: OR_GATE});

            expect(screen.getByText('Protected Content')).toBeInTheDocument();
            expect(can).toHaveBeenCalledWith('venues', PermissionAction.READ);
        });

        test('a satisfied capability entry opens the outlet', () => {
            const can = vi.fn(() => false);
            const hasCapability = vi.fn((key: string) => key === 'roles.manage');
            mockUsePermissionGate.mockReturnValue(allowAllGate({can, hasCapability}));

            renderGuard({any: OR_GATE});

            expect(screen.getByText('Protected Content')).toBeInTheDocument();
            expect(hasCapability).toHaveBeenCalledWith('roles.manage');
        });

        test('both entries denied renders the no-access state', () => {
            mockUsePermissionGate.mockReturnValue(createDenyAllGate());

            renderGuard({any: OR_GATE});

            expect(screen.getByText('No access')).toBeInTheDocument();
            expect(screen.queryByText(/Protected Content/)).not.toBeInTheDocument();
        });

        test('both entries denied honours redirectTo', () => {
            mockUsePermissionGate.mockReturnValue(createDenyAllGate());

            renderGuard({any: OR_GATE, redirectTo: '/fallback'});

            expect(screen.getByText('Fallback Page')).toBeInTheDocument();
        });

        // Fail-closed: an OR over nothing is not a grant. An empty array carries
        // no gate at all, so it lands on the misuse row — which is the DOCUMENTED
        // contract ("an empty `any` renders nothing"), and still denies: no
        // outlet, no permission consulted. `navGating` reaches the same verdict
        // with the other presentation (the entry is hidden).
        test('an empty any array denies without rendering the outlet', () => {
            const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
            const can = vi.fn(() => true);
            const hasCapability = vi.fn(() => true);
            mockUsePermissionGate.mockReturnValue(allowAllGate({can, hasCapability}));

            const {container} = renderGuard({any: []});

            expect(container).toBeEmptyDOMElement();
            expect(screen.queryByText(/Protected Content/)).not.toBeInTheDocument();
            expect(screen.queryByText('No access')).not.toBeInTheDocument();
            expect(can).not.toHaveBeenCalled();
            expect(hasCapability).not.toHaveBeenCalled();

            consoleError.mockRestore();
        });

        // `any` is mutually exclusive with the single-gate props: ANDing locks an
        // audience out, ignoring one silently drops the intent. Misuse renders
        // NOTHING — never the outlet.
        test('any mixed with a single resource is misuse and renders nothing', () => {
            const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

            const {container} = renderGuard({any: OR_GATE, resource: 'venues'});

            expect(container).toBeEmptyDOMElement();
            expect(consoleError).toHaveBeenCalledWith(expect.stringContaining('mutually exclusive'));

            consoleError.mockRestore();
        });

        test('any mixed with a capability is misuse and renders nothing', () => {
            const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

            const {container} = renderGuard({any: OR_GATE, capability: 'roles.manage'});

            expect(container).toBeEmptyDOMElement();

            consoleError.mockRestore();
        });

        // The per-entry allow-list is ANDed on top of the satisfied capability —
        // a granted flag on an unlisted role still denies.
        test('a roles allow-list on a capability entry is ANDed with it', () => {
            mockUsePermissionGate.mockReturnValue(
                allowAllGate({userRole: 'staff', hasCapability: () => true})
            );

            renderGuard({any: [{capability: 'roles.manage', roles: ['manager']}]});

            expect(screen.getByText('No access')).toBeInTheDocument();
            expect(screen.queryByText(/Protected Content/)).not.toBeInTheDocument();
        });

        test('a matching roles allow-list on a capability entry passes', () => {
            mockUsePermissionGate.mockReturnValue(
                allowAllGate({userRole: 'manager', hasCapability: () => true})
            );

            renderGuard({any: [{capability: 'roles.manage', roles: ['manager']}]});

            expect(screen.getByText('Protected Content')).toBeInTheDocument();
        });

        // A bypass org administrator passes an allow-listed entry even before the
        // level resolves.
        test('a bypass user passes an allow-listed capability entry', () => {
            mockUsePermissionGate.mockReturnValue(
                allowAllGate({isBypass: true, userRole: null, hasCapability: () => true})
            );

            renderGuard({any: [{capability: 'roles.manage', roles: ['manager']}]});

            expect(screen.getByText('Protected Content')).toBeInTheDocument();
        });

        // Ordering pin: the not-ready row must short-circuit the OR too, or a
        // role that is still resolving flashes "no access" at users who do have
        // access.
        test('a not-ready gate counts the whole expression as unsatisfied', () => {
            const can = vi.fn(() => true);
            const hasCapability = vi.fn(() => true);
            mockUsePermissionGate.mockReturnValue(allowAllGate({isReady: false, can, hasCapability}));

            renderGuard({any: OR_GATE});

            expect(screen.getByRole('progressbar')).toBeInTheDocument();
            expect(can).not.toHaveBeenCalled();
            expect(hasCapability).not.toHaveBeenCalled();
        });

        test('a load error on the OR path still renders the retryable error state', () => {
            mockUsePermissionGate.mockReturnValue(createDenyAllGate({isError: true}));

            renderGuard({any: OR_GATE});

            expect(screen.getByText('Could not load your permissions')).toBeInTheDocument();
            expect(screen.queryByText('No access')).not.toBeInTheDocument();
        });

        test('the CRUD half of an OR entry ignores a roles allow-list', () => {
            // CRUD entries cannot carry `roles`; the allow-list exists for the
            // capability-backed surfaces the rules authorize by ENUM.
            const can = vi.fn(() => true);
            mockUsePermissionGate.mockReturnValue(allowAllGate({userRole: 'staff', can}));

            renderGuard({any: [{resource: 'venues', action: PermissionAction.READ}], roles: ['manager']});

            // The top-level `roles` prop still ANDs, but the entry itself is a
            // pure bit check.
            expect(can).toHaveBeenCalledWith('venues', PermissionAction.READ);
            expect(screen.getByText('No access')).toBeInTheDocument();
        });
    });
});
