import {fireEvent, render, screen, within} from '@testing-library/react';
import {describe, expect, test, vi} from 'vitest';

import {ThemeProvider} from '@utils/mui';
import PermissionComparison from '@/modules/permissions/components/PermissionComparison';
import {DEFAULT_ROLE_MASK_BY_KIND} from '@/modules/permissions/constants/roleCatalog';
import type {Role, RoleKind} from '@/types/firestore';

const role = (kind: RoleKind, name: string): Role => ({
    id: `org-1:${kind}`, name, kind, description: '', organizationId: 'org-1', createdAt: '', updatedAt: '', createdBy: '', updatedBy: '',
    ...DEFAULT_ROLE_MASK_BY_KIND[kind],
});
const hostess = role('hostess', 'Hostess');
const manager = role('manager', 'Manager');

function renderComparison(roles: Role[] = [hostess, manager]) {
    const onEdit = vi.fn();
    render(<ThemeProvider><PermissionComparison roles={roles} usersPerRole={{'org-1:manager': 1}} onEdit={onEdit} /></ThemeProvider>);

    return onEdit;
}

const marks = (id: string) => within(screen.getByTestId(`perm-row-${id}`)).getAllByRole('img').map((mark) => mark.getAttribute('aria-label'));
const search = (value: string) => fireEvent.change(screen.getByPlaceholderText('Search permissions...'), {target: {value}});

describe('PermissionComparison', () => {
    test('shows for every role whether it can do something', () => {
        renderComparison();

        expect(marks('reservations.update')).toEqual(['Hostess: yes', 'Manager: yes']);
        expect(marks('reservations.delete')).toEqual(['Hostess: no', 'Manager: yes']);
        expect(marks('roles.manage')).toEqual(['Hostess: no', 'Manager: yes']);
    });

    test('compares every venue and scheduler action', () => {
        renderComparison();

        expect(marks('venues.view')).toEqual(['Hostess: no', 'Manager: yes']);
        expect(marks('venues.delete')).toEqual(['Hostess: no', 'Manager: no']);
        expect(marks('schedule.delete')).toEqual(['Hostess: no', 'Manager: yes']);
    });

    test('narrows the list to what differs between the roles', () => {
        renderComparison();
        fireEvent.click(screen.getByRole('switch', {name: 'Only differences'}));

        expect(screen.queryByTestId('perm-row-reservations.update')).not.toBeInTheDocument();
        expect(screen.getByTestId('perm-row-reservations.delete')).toBeInTheDocument();
    });

    test('says so when the roles do not differ', () => {
        renderComparison([hostess, {...hostess, id: 'org-1:copy', name: 'Copy'}]);
        fireEvent.click(screen.getByRole('switch', {name: 'Only differences'}));

        expect(screen.getByText('All roles have the same permissions.')).toBeInTheDocument();
    });

    test('searches by area and by action', () => {
        renderComparison();

        search('tables');
        expect(screen.getByTestId('perm-row-tables.view')).toBeInTheDocument();
        expect(screen.queryByTestId('perm-row-events.view')).not.toBeInTheDocument();
        search('delete');
        expect(screen.getByTestId('perm-row-events.delete')).toBeInTheDocument();
        expect(screen.queryByTestId('perm-row-events.view')).not.toBeInTheDocument();
        search('zzz');
        expect(screen.getByText('No permissions match your search.')).toBeInTheDocument();
    });

    test('opens a role for editing', () => {
        const onEdit = renderComparison();
        fireEvent.click(screen.getByRole('button', {name: 'Edit Manager'}));

        expect(onEdit).toHaveBeenCalledWith(manager);
    });
});
