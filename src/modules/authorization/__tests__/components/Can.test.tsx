import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {render, screen} from '@testing-library/react';

import type {PermissionGate} from '@/hooks/permissions.hooks';
import Can from '@modules/authorization/components/Can';
import {createDenyAllGate, createPermissionGate, createRoleGate} from '@/testing/permissionGate';
import {PermissionAction} from '@/utils/permission';

const mockUsePermissionGate = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/permissions.hooks', () => ({
    usePermissionGate: mockUsePermissionGate,
}));

/** Renders the children block as a uniquely identifiable control. */
function Secret(): React.JSX.Element {
    return <button type='button'>Secret Action</button>;
}

function renderCan(props: Omit<Parameters<typeof Can>[0], 'children'>) {
    return render(<Can {...props}><Secret /></Can>);
}

describe('Can', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUsePermissionGate.mockReturnValue(createPermissionGate());
    });

    describe('CRUD gates', () => {
        test('given a granted resource, when rendered, then the children appear', () => {
            // GIVEN the role may read events
            mockUsePermissionGate.mockReturnValue(createRoleGate({resources: ['events']}));

            // WHEN a READ-gated control renders
            renderCan({resource: 'events'});

            // THEN the control is in the DOM
            expect(screen.getByRole('button', {name: 'Secret Action'})).toBeInTheDocument();
        });

        test('given a denied resource, when rendered, then the children are hidden', () => {
            // GIVEN the role may not read events
            mockUsePermissionGate.mockReturnValue(createRoleGate({}));

            // WHEN a READ-gated control renders
            renderCan({resource: 'events'});

            // THEN nothing is rendered — hidden, not disabled
            expect(screen.queryByRole('button', {name: 'Secret Action'})).not.toBeInTheDocument();
        });

        test('given no action prop, when rendered, then the READ bit is checked', () => {
            // GIVEN a role that may only create events (not read)
            const can = vi.fn().mockReturnValue(false);
            const gate: PermissionGate = {...createPermissionGate(), can};
            mockUsePermissionGate.mockReturnValue(gate);

            // WHEN a gate with no action renders
            renderCan({resource: 'events'});

            // THEN the default is READ
            expect(can).toHaveBeenCalledWith('events', PermissionAction.READ);
            expect(screen.queryByRole('button', {name: 'Secret Action'})).not.toBeInTheDocument();
        });

        test('given an explicit action, when rendered, then that exact bit is checked', () => {
            // GIVEN a role that may read but not create events
            const can = vi.fn().mockImplementation(
                (resource: string, action: number) => resource === 'events' && action === PermissionAction.READ
            );
            mockUsePermissionGate.mockReturnValue({...createPermissionGate(), can});

            // WHEN a CREATE-gated control renders
            renderCan({resource: 'events', action: PermissionAction.CREATE});

            // THEN CREATE was requested and the control is hidden
            expect(can).toHaveBeenCalledWith('events', PermissionAction.CREATE);
            expect(screen.queryByRole('button', {name: 'Secret Action'})).not.toBeInTheDocument();
        });
    });

    describe('capability gates', () => {
        test('given a granted capability, when rendered, then the children appear', () => {
            // GIVEN the role carries roles.manage
            mockUsePermissionGate.mockReturnValue(createRoleGate({capabilities: ['roles.manage']}));

            // WHEN the capability-gated control renders
            renderCan({capability: 'roles.manage'});

            // THEN the control is present
            expect(screen.getByRole('button', {name: 'Secret Action'})).toBeInTheDocument();
        });

        test('given a missing capability, when rendered, then the children are hidden', () => {
            // GIVEN a role with no capability flags
            mockUsePermissionGate.mockReturnValue(createRoleGate({}));

            // WHEN the capability-gated control renders
            renderCan({capability: 'roles.manage'});

            // THEN nothing is rendered
            expect(screen.queryByRole('button', {name: 'Secret Action'})).not.toBeInTheDocument();
        });

        test('given both props, when rendered, then the CRUD bit decides (documented precedence)', () => {
            // GIVEN a developer supplies both props — they are documented as mutually
            // exclusive, and the resolution matches `PermissionGuard`: resource first.
            const can = vi.fn().mockReturnValue(false);
            mockUsePermissionGate.mockReturnValue({
                ...createRoleGate({capabilities: ['roles.manage']}),
                can,
            });

            // WHEN both gates are supplied
            renderCan({resource: 'events', capability: 'roles.manage'});

            // THEN the (denied) CRUD bit decides and the control is hidden
            expect(can).toHaveBeenCalledWith('events', PermissionAction.READ);
            expect(screen.queryByRole('button', {name: 'Secret Action'})).not.toBeInTheDocument();
        });
    });

    describe('fail-closed readiness', () => {
        test('given an unresolved gate, when a CRUD control renders, then the children are hidden', () => {
            // GIVEN the role document has not settled
            const can = vi.fn().mockReturnValue(true);
            mockUsePermissionGate.mockReturnValue({...createPermissionGate(), isReady: false, can});

            // WHEN the control renders
            renderCan({resource: 'events'});

            // THEN it is hidden and the role is never consulted
            expect(screen.queryByRole('button', {name: 'Secret Action'})).not.toBeInTheDocument();
            expect(can).not.toHaveBeenCalled();
        });

        test('given an unresolved gate, when a capability control renders, then the children are hidden', () => {
            // GIVEN the role document has not settled
            mockUsePermissionGate.mockReturnValue({...createPermissionGate(), isReady: false});

            // WHEN the control renders
            renderCan({capability: 'dashboard.view'});

            // THEN it is hidden rather than optimistically shown
            expect(screen.queryByRole('button', {name: 'Secret Action'})).not.toBeInTheDocument();
        });
    });

    describe('fallback', () => {
        test('given a denied gate and a fallback, when rendered, then the fallback replaces the children', () => {
            // GIVEN the role has no venues CREATE
            mockUsePermissionGate.mockReturnValue(createDenyAllGate());

            // WHEN the control renders with a fallback
            render(
                <Can resource='venues' action={PermissionAction.CREATE} fallback={<p>No access</p>}>
                    <Secret />
                </Can>
            );

            // THEN the fallback explains the absence instead of leaving a hole
            expect(screen.getByText('No access')).toBeInTheDocument();
            expect(screen.queryByRole('button', {name: 'Secret Action'})).not.toBeInTheDocument();
        });

        test('given an unresolved gate and a fallback, when rendered, then the fallback is shown', () => {
            // GIVEN the role document has not settled
            mockUsePermissionGate.mockReturnValue(createDenyAllGate({isReady: false}));

            // WHEN the control renders with a fallback
            render(
                <Can resource='venues' action={PermissionAction.CREATE} fallback={<p>No access</p>}>
                    <Secret />
                </Can>
            );

            // THEN the fallback stands in immediately
            expect(screen.getByText('No access')).toBeInTheDocument();
        });

        test('given a granted gate and a fallback, when rendered, then the fallback is not shown', () => {
            // GIVEN the role may create venues
            mockUsePermissionGate.mockReturnValue(createPermissionGate());

            // WHEN the control renders with a fallback
            render(
                <Can resource='venues' action={PermissionAction.CREATE} fallback={<p>No access</p>}>
                    <Secret />
                </Can>
            );

            // THEN only the real control renders
            expect(screen.getByRole('button', {name: 'Secret Action'})).toBeInTheDocument();
            expect(screen.queryByText('No access')).not.toBeInTheDocument();
        });
    });

    describe('misuse', () => {
        test('given no resource and no capability, when rendered, then nothing is shown and DEV logs an error', () => {
            // GIVEN a developer forgot the gate
            const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
            mockUsePermissionGate.mockReturnValue(createPermissionGate());

            // WHEN the control renders
            renderCan({});

            // THEN it hides (never accidentally grants) and reports the mistake
            expect(screen.queryByRole('button', {name: 'Secret Action'})).not.toBeInTheDocument();
            expect(consoleError).toHaveBeenCalledWith(expect.stringContaining('[Can]'));

            consoleError.mockRestore();
        });

        test('given no gate and a fallback, when rendered, then the fallback is shown', () => {
            // GIVEN a developer forgot the gate but supplied a fallback
            const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
            mockUsePermissionGate.mockReturnValue(createPermissionGate());

            // WHEN the control renders
            render(
                <Can fallback={<p>No access</p>}>
                    <Secret />
                </Can>
            );

            // THEN the fallback keeps the layout intact
            expect(screen.getByText('No access')).toBeInTheDocument();

            consoleError.mockRestore();
        });

        // The dev-only diagnostic is stripped from production builds, so the
        // concealment path must be asserted explicitly or it ships untested.
        test('given no resource and no capability in a non-DEV build, then nothing is shown and no error is logged', () => {
            // GIVEN a production build (import.meta.env.DEV is false)
            const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
            mockUsePermissionGate.mockReturnValue(createPermissionGate());
            vi.stubEnv('DEV', false);

            // WHEN the control renders
            renderCan({});

            // THEN it still conceals, silently
            expect(screen.queryByRole('button', {name: 'Secret Action'})).not.toBeInTheDocument();
            expect(consoleError).not.toHaveBeenCalled();

            vi.unstubAllEnvs();
            consoleError.mockRestore();
        });
    });
});
