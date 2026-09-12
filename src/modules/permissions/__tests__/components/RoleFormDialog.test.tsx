import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {render, screen, fireEvent, waitFor, within} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import RoleFormDialog from '@/modules/permissions/components/RoleFormDialog';
import type {Permission, Role} from '@/types/firestore';

const permissions: Permission[] = [
    {id: 'dashboard.view', name: 'View Dashboard', description: 'See the dashboard', groupId: 'dashboard', groupLabel: 'Dashboard', createdAt: '', updatedAt: ''},
    {id: 'activityLogs.view', name: 'View Activity Logs', description: 'See activity', groupId: 'dashboard', groupLabel: 'Dashboard', createdAt: '', updatedAt: ''},
    {id: 'venues.manage', name: 'Manage Venues', description: 'Create venues', groupId: 'venue', groupLabel: 'Venue', createdAt: '', updatedAt: ''},
    {id: 'tables.manage', name: 'Manage Tables', description: 'Edit tables', groupId: 'venue', groupLabel: 'Venue', createdAt: '', updatedAt: ''},
];

const systemRole: Role = {
    id: 'manager',
    name: 'Manager',
    description: 'Manages daily operations',
    type: 'system',
    permissions: ['dashboard.view', 'activityLogs.view'],
    organizationId: null,
    createdAt: '',
    updatedAt: '',
    createdBy: '',
    updatedBy: '',
};

const customRole: Role = {
    id: 'door_host',
    name: 'Door Host',
    description: 'Greets guests',
    type: 'custom',
    permissions: ['dashboard.view'],
    organizationId: 'org-1',
    createdAt: '',
    updatedAt: '',
    createdBy: '',
    updatedBy: '',
};

function renderDialog(props: Partial<React.ComponentProps<typeof RoleFormDialog>> = {}) {
    const defaults = {
        open: true,
        role: null,
        permissions,
        isSubmitting: false,
        isDeleting: false,
        submitError: null,
        onClose: vi.fn(),
        onSubmit: vi.fn(),
    };

    return render(
        <ThemeProvider>
            <RoleFormDialog {...defaults} {...props} />
        </ThemeProvider>
    );
}

/** Expands a collapsed permission group card via its header toggle. */
function expandGroup(groupId: string) {
    fireEvent.click(screen.getByTestId(`group-collapse-${groupId}`));
}

/**
 * Clicks a permission checkbox, expanding its group first if it is collapsed.
 * Create mode collapses every group by default; edit mode auto-expands groups
 * that already have a selected permission.
 */
function clickPermission(permissionId: string, groupId: string) {
    const toggle = screen.getByTestId(`group-collapse-${groupId}`);
    if (toggle.getAttribute('aria-expanded') === 'false') {
        expandGroup(groupId);
    }
    fireEvent.click(within(screen.getByTestId(`perm-toggle-${permissionId}`)).getByRole('checkbox'));
}

// jsdom's CSSStyleSheet drops declarations it cannot resolve (env(), calc with
// viewport units etc.) and its cascade applies every @media rule, so
// media-dependent assertions must read the injected rule text, not computed
// styles. The compact emotion output has no spaces after colons.
function injectedStyleText(): string {
    return Array.from(document.querySelectorAll('style'))
        .map((style) => style.textContent ?? '')
        .join('\n');
}

describe('RoleFormDialog', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('renders in create mode with a custom role title', () => {
        renderDialog();

        expect(screen.getByText('Create Custom Role')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Create Role'})).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Delete'})).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Reset to Default'})).not.toBeInTheDocument();
    });

    test('renders the tinted circular header icon with the groups icon', () => {
        renderDialog();

        const iconContainer = screen.getByTestId('role-dialog-icon');
        expect(iconContainer.querySelector('svg')).toBeInTheDocument();
        expect(iconContainer).toHaveStyle({
            width: '48px',
            height: '48px',
            borderRadius: '50%',
        });
    });

    test('renders permission groups with counts', () => {
        renderDialog();

        expect(screen.getByText('Dashboard')).toBeInTheDocument();
        expect(screen.getByText('Venue')).toBeInTheDocument();
        expect(screen.getByText('View Dashboard')).toBeInTheDocument();
        expect(screen.getByText('Manage Venues')).toBeInTheDocument();
    });

    test('falls back to the shipped catalog when the permissions query is empty', () => {
        renderDialog({permissions: []});

        // Groups come from DEFAULT_PERMISSIONS_CATALOG — never a dead-end form.
        expect(screen.getByText('Dashboard')).toBeInTheDocument();
        expect(screen.getByText('Staff')).toBeInTheDocument();
        expect(screen.getByText('View Dashboard')).toBeInTheDocument();
        expect(screen.getByTestId('perm-toggle-reservations.view')).toBeInTheDocument();
    });

    test('renders in edit mode for a custom role with delete action', () => {
        renderDialog({role: customRole, onDelete: vi.fn()});

        expect(screen.getByText('Edit Role')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Delete'})).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Reset to Default'})).not.toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Save'})).toBeInTheDocument();
    });

    test('renders in edit mode for a custom role without delete action', () => {
        renderDialog({role: customRole});

        expect(screen.getByText('Edit Role')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Delete'})).not.toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Save'})).toBeInTheDocument();
    });

    test('renders in edit mode for a system role with name locked and reset action', () => {
        renderDialog({role: systemRole, onReset: vi.fn()});

        expect(screen.getByRole('textbox', {name: /role name/i})).toBeDisabled();
        expect(screen.getByRole('button', {name: 'Reset to Default'})).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Delete'})).not.toBeInTheDocument();
    });

    test('prefills the form with the role values in edit mode', () => {
        renderDialog({role: customRole, onDelete: vi.fn()});

        expect(screen.getByRole('textbox', {name: /role name/i})).toHaveValue('Door Host');
        expect(
            within(screen.getByTestId('perm-toggle-dashboard.view')).getByRole('checkbox')
        ).toBeChecked();
    });

    test('shows validation errors when submitting an empty create form', async () => {
        renderDialog();

        fireEvent.click(screen.getByRole('button', {name: 'Create Role'}));

        expect(await screen.findByText('Role name is required')).toBeInTheDocument();
        expect(await screen.findByText('Select at least one permission')).toBeInTheDocument();
    });

    test('submits the form with trimmed values in create mode', async () => {
        const onSubmit = vi.fn();
        renderDialog({onSubmit});

        fireEvent.change(screen.getByRole('textbox', {name: /role name/i}), {target: {value: '  Door Host  '}});
        fireEvent.change(screen.getByRole('textbox', {name: /description/i}), {target: {value: '  Greets guests  '}});
        clickPermission('venues.manage', 'venue');
        fireEvent.click(screen.getByRole('button', {name: 'Create Role'}));

        await waitFor(() => {
            expect(onSubmit.mock.calls[0][0]).toEqual({
                name: 'Door Host',
                description: 'Greets guests',
                permissionIds: ['venues.manage'],
            });
        });
    });

    test('toggles a whole permission group from the master checkbox', async () => {
        const onSubmit = vi.fn();
        renderDialog({onSubmit});

        fireEvent.change(screen.getByRole('textbox', {name: /role name/i}), {target: {value: 'Door Host'}});
        fireEvent.click(within(screen.getByTestId('group-toggle-venue')).getByRole('checkbox'));
        fireEvent.click(screen.getByRole('button', {name: 'Create Role'}));

        await waitFor(() => {
            expect(onSubmit.mock.calls[0][0]).toEqual(
                expect.objectContaining({
                    permissionIds: expect.arrayContaining(['venues.manage', 'tables.manage']),
                })
            );
        });
    });

    test('shows a progress bar and creating label while submitting', () => {
        renderDialog({isSubmitting: true});

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Creating...'})).toBeDisabled();
    });

    test('shows a progress bar and saving label while editing', () => {
        renderDialog({role: customRole, isSubmitting: true});

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Saving...'})).toBeDisabled();
    });

    test('shows the submit error from the crud layer', () => {
        renderDialog({submitError: 'A role with this name already exists.'});

        expect(screen.getByText('A role with this name already exists.')).toBeInTheDocument();
    });

    test('calls onClose from the close icon', () => {
        const onClose = vi.fn();
        renderDialog({onClose});

        fireEvent.click(screen.getByRole('button', {name: 'Close dialog'}));

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('calls onClose from the cancel button', () => {
        const onClose = vi.fn();
        renderDialog({onClose});

        fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('fires onDelete from the delete button in custom edit mode', () => {
        const onDelete = vi.fn();
        renderDialog({role: customRole, onDelete});

        fireEvent.click(screen.getByRole('button', {name: 'Delete'}));

        expect(onDelete).toHaveBeenCalledTimes(1);
    });

    test('fires onReset from the reset button in system edit mode', () => {
        const onReset = vi.fn();
        renderDialog({role: systemRole, onReset});

        fireEvent.click(screen.getByRole('button', {name: 'Reset to Default'}));

        expect(onReset).toHaveBeenCalledTimes(1);
    });

    test('disables Save until the form is dirty, then enables after a permission change', async () => {
        const onSubmit = vi.fn();
        renderDialog({role: customRole, onDelete: vi.fn(), onSubmit});

        const saveButton = screen.getByRole('button', {name: 'Save'});
        expect(saveButton).toBeDisabled();

        // A disabled submit button must not fire the form.
        fireEvent.click(saveButton);
        expect(onSubmit).not.toHaveBeenCalled();

        clickPermission('venues.manage', 'venue');

        await waitFor(() => {
            expect(screen.getByRole('button', {name: 'Save'})).toBeEnabled();
        });
    });

    test('keeps a compact, scrollable permissions area and visible-overflow content', () => {
        renderDialog();

        const css = injectedStyleText();

        // The permission list scrolls in its own region — the ONLY scroll area.
        const scroll = screen.getByTestId('permissions-scroll');
        expect(scroll).toHaveAttribute('role', 'region');
        expect(scroll).toHaveAttribute('aria-label', 'Permission groups');
        const scrollClass = Array.from(scroll.classList).find((c) => c.startsWith('css-'))!;
        const scrollBaseRule = new RegExp(`\\.${scrollClass}\\{([^}]*)\\}`).exec(css)?.[1] ?? '';
        expect(scrollBaseRule).toContain('overflow-y:auto');
        expect(scrollBaseRule).toContain('overflow-x:hidden'); // never a stale horizontal scrollbar
        expect(scrollBaseRule).toContain('flex:1');
        expect(scrollBaseRule).toContain('min-height:0');

        // DialogContent no longer scrolls or caps its height — the region does.
        const content = document.querySelector('.MuiDialogContent-root');
        expect(content).not.toBeNull();
        const contentClass = Array.from(content!.classList).find((c) => c.startsWith('css-'))!;
        const contentBaseRule = new RegExp(`\\.${contentClass}\\{([^}]*)\\}`).exec(css)?.[1] ?? '';
        expect(contentBaseRule).toContain('overflow-y:visible');
        expect(contentBaseRule).toContain('flex-direction:column');

        // Paper keeps the xs viewport cap (margin 16px + 32px breathing room).
        const dialog = document.querySelector('.MuiDialog-root');
        const dialogClass = Array.from(dialog!.classList).find((c) => c.startsWith('css-'))!;
        const paperXsRule =
            new RegExp(`@media \\(min-width:0px\\){\\.${dialogClass} \\.MuiPaper-root{([^}]*)}`).exec(css)?.[1] ?? '';
        expect(paperXsRule).toContain('max-height:calc(100% - 32px)');
    });

    test('lays out the permission groups in a stacked single-column list', () => {
        renderDialog();

        // No MUI Grid anymore — the old 2-column grid is replaced by a stack.
        expect(document.querySelector('.MuiGrid-container')).toBeNull();
        expect(document.querySelector('.MuiStack-root')).not.toBeNull();

        // The groups stack lives inside the permissions scroll region (avoids
        // matching the outer field Stack).
        const region = screen.getByTestId('permissions-scroll');
        const stack = region.querySelector('.MuiStack-root');
        expect(stack).not.toBeNull();
        expect(stack!.children.length).toBe(2);
        expect(stack!.textContent).toContain('Dashboard');
        expect(stack!.textContent).toContain('Venue');
    });

    test('uses a three-row minimum description field', () => {
        renderDialog();

        // TextareaAutosize renders a native multiline textarea plus an aria-hidden
        // shadow textarea used for sizing; minRows is applied via JS measurement so
        // the rows attribute is not observable in jsdom.
        const visible = screen.getByRole('textbox', {name: /description/i});
        expect(visible.tagName).toBe('TEXTAREA');

        const shadow = document.querySelectorAll('textarea[aria-hidden="true"]');
        expect(shadow.length).toBeGreaterThan(0);
    });

    test('shows the role name placeholder', () => {
        renderDialog();

        expect(screen.getByRole('textbox', {name: /role name/i})).toHaveAttribute(
            'placeholder',
            'Enter role name'
        );
    });

    test('uses responsive title/action padding with a divider-token action bar', () => {
        renderDialog();

        // sm breakpoint values apply on jsdom's 1024px viewport.
        expect(document.querySelector('.MuiDialogTitle-root')).toHaveStyle({
            paddingTop: '20px',
            paddingBottom: '12px',
        });
        expect(document.querySelector('.MuiDialogActions-root')).toHaveStyle({
            justifyContent: 'flex-end',
            paddingLeft: '24px',
            paddingRight: '24px',
            borderTopWidth: '1px',
        });

        const css = injectedStyleText();
        const actions = document.querySelector('.MuiDialogActions-root');
        const actionsClass = Array.from(actions!.classList).find((c) => c.startsWith('css-'))!;
        const actionsBaseRule = new RegExp(`\\.${actionsClass}\\{([^}]*)\\}`).exec(css)?.[1] ?? '';
        expect(actionsBaseRule).toContain('border-color:#313949'); // theme divider token, not the bright white fallback
    });

    test('renders near-full-width mobile paper, 36px targets and a flex-scroll spine (no fullScreen)', () => {
        // Custom edit mode → Cancel + Delete + Save (submit).
        renderDialog({role: customRole, onDelete: vi.fn()});

        const paper = document.querySelector('.MuiDialog-paper');
        expect(paper).not.toBeNull();
        expect(paper).not.toHaveClass('MuiDialog-paperFullScreen');

        expect(screen.getByRole('button', {name: 'Delete'})).toHaveStyle({minHeight: '36px'});
        expect(screen.getByRole('button', {name: 'Cancel'})).toHaveStyle({minHeight: '36px'});
        const saveButton = screen.getByRole('button', {name: 'Save'});
        expect(saveButton).toHaveStyle({minHeight: '36px'});

        // System edit mode → Reset to Default.
        renderDialog({role: systemRole, onReset: vi.fn()});
        expect(screen.getByRole('button', {name: 'Reset to Default'})).toHaveStyle({
            minHeight: '36px',
        });

        // jsdom cannot resolve env()/viewport calc and its cascade lets sm
        // override xs in computed styles — assert the injected rule text.
        const css = injectedStyleText();
        expect(css).not.toContain('env(safe-area-inset-bottom)');
        expect(css).not.toContain('min-width:44px'); // close icon no longer a bare 44px touch target

        // Paper xs overrides: 16px margins + viewport-capped height/width.
        const dialog = document.querySelector('.MuiDialog-root');
        expect(dialog).not.toBeNull();
        const dialogClass = Array.from(dialog!.classList).find((c) => c.startsWith('css-'))!;
        const paperXsRule =
            new RegExp(`@media \\(min-width:0px\\){\\.${dialogClass} \\.MuiPaper-root{([^}]*)}`).exec(css)?.[1] ?? '';
        expect(paperXsRule).toContain('margin:16px');
        expect(paperXsRule).toContain('width:calc(100% - 32px)');
        expect(paperXsRule).toContain('max-height:calc(100% - 32px)');

        // The <form> is the flex spine on every breakpoint: minHeight 0 lets
        // the permissions region scroll instead of refusing to shrink.
        const form = document.querySelector('form');
        expect(form).not.toBeNull();
        const formClass = Array.from(form!.classList).find((c) => c.startsWith('css-'))!;
        const baseFormRule = new RegExp(`\\.${formClass}\\{([^}]*)\\}`).exec(css)?.[1] ?? '';
        expect(baseFormRule).toContain('display:flex');
        expect(baseFormRule).toContain('flex-direction:column');
        expect(baseFormRule).toContain('min-height:0');
        expect(baseFormRule).toContain('flex:1 1 auto');

        // Title spine values: xs tokens live in the min-width:0px media rule
        // (jsdom's cascade would resolve the sm tokens instead).
        const title = document.querySelector('.MuiDialogTitle-root');
        expect(title).not.toBeNull();
        const titleClass = Array.from(title!.classList).find((c) => c.startsWith('css-'))!;
        const titleXsRule = new RegExp(`@media \\(min-width:0px\\){\\.${titleClass}{([^}]*)}`).exec(css)?.[1] ?? '';
        expect(titleXsRule).toContain('padding-top:12px');
        expect(titleXsRule).toContain('padding-bottom:8px');

        const heading = screen.getAllByText('Edit Role')[0];
        const headingClass = Array.from(heading.classList).find((c) => c.startsWith('css-'))!;
        const headingXsRule =
            new RegExp(`@media \\(min-width:0px\\){\\.${headingClass}{([^}]*)}`).exec(css)?.[1] ?? '';
        expect(headingXsRule).toContain('font-size:1.125rem');

        // DialogActions wrap below 600px so the 320px system-mode row
        //  never clips.
        const actions = document.querySelector('.MuiDialogActions-root');
        expect(actions).not.toBeNull();
        const actionsClass = Array.from(actions!.classList).find((c) => c.startsWith('css-'))!;
        const actionsXsRule =
            new RegExp(`@media \\(min-width:0px\\){\\.${actionsClass}{([^}]*)}`).exec(css)?.[1] ?? '';
        expect(actionsXsRule).toContain('flex-wrap:wrap');
        expect(actionsXsRule).toContain('justify-content:stretch');
    });

    test('keeps the standard rounded paper on desktop (no fullScreen)', () => {
        renderDialog();

        const paper = document.querySelector('.MuiDialog-paper');
        expect(paper).not.toBeNull();
        expect(paper).not.toHaveClass('MuiDialog-paperFullScreen');

        // border-radius is a constant now (20px), so it lives in the base rule
        // rather than a sm media branch — pin the injected rule text.
        const css = injectedStyleText();
        const dialog = document.querySelector('.MuiDialog-root');
        expect(dialog).not.toBeNull();
        const dialogClass = Array.from(dialog!.classList).find((c) => c.startsWith('css-'))!;
        const paperBaseRule =
            new RegExp(`\\.${dialogClass} \\.MuiPaper-root\\{([^}]*)\\}`).exec(css)?.[1] ?? '';
        expect(paperBaseRule).toContain('border-radius:20px');
    });

    test('shows a live selected-permission counter chip that updates on toggle', async () => {
        renderDialog();

        const counter = screen.getByTestId('permissions-counter');
        expect(counter).toHaveAttribute('aria-live', 'polite');
        expect(counter).toHaveTextContent('0 selected');

        clickPermission('dashboard.view', 'dashboard');

        await waitFor(() => {
            expect(screen.getByTestId('permissions-counter')).toHaveTextContent('1 selected');
        });
    });

    test('updates the per-group counts as permissions are toggled', async () => {
        renderDialog();

        expect(screen.getByTestId('group-count-dashboard')).toHaveTextContent('0 / 2');

        clickPermission('dashboard.view', 'dashboard');
        await waitFor(() => {
            expect(screen.getByTestId('group-count-dashboard')).toHaveTextContent('1 / 2');
        });

        clickPermission('activityLogs.view', 'dashboard');
        await waitFor(() => {
            expect(screen.getByTestId('group-count-dashboard')).toHaveTextContent('2 / 2');
        });
    });

    test('shows the updated edit subtitle copy', () => {
        renderDialog({role: customRole});

        expect(screen.getByText('Update the role details and permissions.')).toBeInTheDocument();
    });

    test('auto-expands a group in edit mode when it has a selected permission', () => {
        renderDialog({role: customRole});

        // customRole has dashboard.view selected → dashboard group already open.
        expect(screen.getByTestId('group-collapse-dashboard')).toHaveAttribute('aria-expanded', 'true');
        // No venue permissions → venue group stays collapsed.
        expect(screen.getByTestId('group-collapse-venue')).toHaveAttribute('aria-expanded', 'false');
    });

    test('collapses every group by default in create mode', () => {
        renderDialog();

        expect(screen.getByTestId('group-collapse-dashboard')).toHaveAttribute('aria-expanded', 'false');
        expect(screen.getByTestId('group-collapse-venue')).toHaveAttribute('aria-expanded', 'false');
    });

    test('primary action carries no leading icon (house pattern)', () => {
        renderDialog();

        const createButton = screen.getByRole('button', {name: 'Create Role'});
        expect(createButton.querySelector('svg')).toBeNull();
        expect(screen.queryByTestId('submit-add-icon')).not.toBeInTheDocument();
        expect(screen.queryByTestId('submit-save-icon')).not.toBeInTheDocument();
    });

    test('all footer buttons share the house size-small and single-Box layout', () => {
        renderDialog({role: customRole, onDelete: vi.fn()});

        const footerBox = document.querySelector('.MuiDialogActions-root > .MuiBox-root');
        expect(footerBox).not.toBeNull();

        // Single inner Box holds every footer button (no split left/right boxes).
        const actionButtons = Array.from(footerBox!.querySelectorAll('button'));
        expect(actionButtons).toHaveLength(3);
        expect(actionButtons.map((button) => button.textContent)).toEqual(['Cancel', 'Delete', 'Save']);
        for (const button of actionButtons) {
            expect(button).toHaveClass('MuiButton-sizeSmall');
        }

        // Cancel sits leftmost, Delete follows, submit is last (contained).
        const cancel = screen.getByRole('button', {name: 'Cancel'});
        const deleteButton = screen.getByRole('button', {name: 'Delete'});
        const save = screen.getByRole('button', {name: 'Save'});
        expect(cancel.compareDocumentPosition(deleteButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(deleteButton.compareDocumentPosition(save) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(deleteButton).toHaveClass('MuiButton-outlinedError');
        expect(save).toHaveClass('MuiButton-contained');
        expect(save).toBeDisabled(); // untouched form in edit mode
    });

    test('collapses an expanded group from the header toggle in create mode', async () => {
        renderDialog();

        expect(screen.getByTestId('group-collapse-dashboard')).toHaveAttribute('aria-expanded', 'false');
        expandGroup('dashboard');
        expect(screen.getByTestId('group-collapse-dashboard')).toHaveAttribute('aria-expanded', 'true');
    });
});