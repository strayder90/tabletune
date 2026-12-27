import React from 'react';
import {describe, expect, test, vi, afterEach} from 'vitest';

import {render, screen, fireEvent, waitFor, within} from '@testing-library/react';
import {ThemeProvider} from '@utils/mui';
import CreateStaffDialog from '@modules/staff/components/CreateStaffDialog';
import type {CreateStaffDialogProps, StaffMember} from '@modules/staff/types';
import {computeEditDirty, validateForm} from '@modules/staff/utils/staffForm';

const INVALID_LOGIN = 'Use letters, numbers, dots and dashes only, such as maria or maria.k';

const defaultProps = {
    open: true,
    onClose: vi.fn(),
    onSubmit: vi.fn(),
    isSubmitting: false,
    venues: [
        {id: 'venue-1', name: 'Luminus Vienna'},
        {id: 'venue-2', name: 'Luminus Downtown'},
        {id: 'venue-3', name: 'Luminus Rooftop'},
    ],
    loginDomain: 'luminus.org',
};

const editStaff: StaffMember = {
    id: 'user-1',
    firstName: 'Maria',
    lastName: 'Schmidt',
    email: 'maria@luminus.org',
    phoneNumber: '+1 (555) 000-0000',
    role: 'manager',
    organizationId: 'org-1',
    venueIds: ['venue-1'],
    status: 'active',
    createdAt: '01/03/2026',
    updatedAt: '01/03/2026',
    createdBy: 'admin',
    updatedBy: 'admin',
};

function renderDialog(props: Partial<CreateStaffDialogProps> = {}) {
    return render(
        <ThemeProvider>
            <CreateStaffDialog {...defaultProps} {...props} />
        </ThemeProvider>
    );
}

function getFirstNameInput(): HTMLInputElement {
    return screen.getByRole('textbox', {name: /first name/i}) as HTMLInputElement;
}

function getLastNameInput(): HTMLInputElement {
    return screen.getByRole('textbox', {name: /last name/i}) as HTMLInputElement;
}

function getPasswordInput(): HTMLInputElement {
    // Password inputs don't have role="textbox", use getByLabelText
    return screen.getByLabelText(/^password/i) as HTMLInputElement;
}

function getPhoneInput(): HTMLInputElement {
    return screen.getByRole('textbox', {name: 'Phone Number'}) as HTMLInputElement;
}

function openVenues(): void {
    fireEvent.click(screen.getByRole('button', {name: /^venues/i, expanded: false}));
}

function toggleVenue(name: string): void {
    if (screen.queryByRole('button', {name: /^venues/i, expanded: false})) openVenues();

    fireEvent.click(screen.getByRole('checkbox', {name}));
}

/** Fill all required fields with valid data. Assumes dialog is in create mode. */
async function fillAllFields(): Promise<void> {
    fireEvent.change(getFirstNameInput(), {target: {value: 'John'}});
    fireEvent.change(getLastNameInput(), {target: {value: 'Doe'}});
    const emailInput = screen.getByLabelText(/^email/i) as HTMLInputElement;
    fireEvent.change(emailInput, {target: {value: 'john.doe'}});
    fireEvent.change(getPasswordInput(), {target: {value: 'password123'}});
    // Select role
    const roleSelect = screen.getByLabelText(/^role/i);
    fireEvent.mouseDown(roleSelect);
    const roleListbox = await screen.findByRole('listbox', {hidden: true});
    fireEvent.click(within(roleListbox).getByText('Manager'));
    // Select venue via card click
    toggleVenue('Luminus Vienna');
}

describe('CreateStaffDialog', () => {
    afterEach(() => {
        vi.clearAllMocks();
    });

    test('renders with title and fields', () => {
        renderDialog();

        expect(screen.getByText('Create New User')).toBeInTheDocument();
        expect(screen.getByText('Add members and assign them to your venues.')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /create/i})).toBeInTheDocument();
        expect(screen.getByText('Cancel')).toBeInTheDocument();
        expect(screen.getByText('Reset')).toBeInTheDocument();

        // Delete is an edit-mode-only trigger; absent in create mode
        expect(screen.queryByRole('button', {name: /^delete$/i})).not.toBeInTheDocument();
    });

    test('create button is disabled until all required fields are filled', async () => {
        const onSubmit = vi.fn();
        renderDialog({onSubmit});

        const createButton = screen.getByRole('button', {name: /create/i});

        // Empty form → disabled
        expect(createButton).toBeDisabled();

        // Fill all fields except venue → still disabled
        fireEvent.change(getFirstNameInput(), {target: {value: 'John'}});
        fireEvent.change(getLastNameInput(), {target: {value: 'Doe'}});
        const emailInput = screen.getByLabelText(/^email/i) as HTMLInputElement;
        fireEvent.change(emailInput, {target: {value: 'john.doe'}});
        fireEvent.change(getPasswordInput(), {target: {value: 'password123'}});
        fireEvent.mouseDown(screen.getByLabelText(/^role/i));
        const roleListbox = await screen.findByRole('listbox', {hidden: true});
        fireEvent.click(within(roleListbox).getByText('Manager'));
        expect(createButton).toBeDisabled();

        // Select venue via card click → enabled
        toggleVenue('Luminus Vienna');
        expect(createButton).toBeEnabled();

        expect(onSubmit).not.toHaveBeenCalled();
    });

    test('create button enabled when all required fields filled', async () => {
        renderDialog();

        await fillAllFields();

        expect(screen.getByRole('button', {name: /create/i})).toBeEnabled();
    });

    test('does not call onSubmit when form has validation errors', async () => {
        const onSubmit = vi.fn();
        renderDialog({onSubmit});

        // Fill all fields, then clear first name so form is invalid
        await fillAllFields();

        // Clear first name — Create re-locks (gate re-locks when a field is emptied)
        fireEvent.change(getFirstNameInput(), {target: {value: ''}});
        const createButton = screen.getByRole('button', {name: /create/i});
        expect(createButton).toBeDisabled();

        // Click is a no-op — onSubmit never fires
        fireEvent.click(createButton);

        await waitFor(() => {
            expect(onSubmit).not.toHaveBeenCalled();
        });
    });

    test('edit mode Save starts disabled; dirtying enables; cleared-field validation still blocks submit', async () => {
        const onSubmit = vi.fn();
        renderDialog({staff: editStaff, onDelete: vi.fn(), onSubmit});

        // Save must start disabled — pristine edit form has no changes to persist
        const saveButton = screen.getByRole('button', {name: /save/i});
        expect(saveButton).toBeDisabled();

        // Dirtying a field enables Save
        fireEvent.change(getFirstNameInput(), {target: {value: 'Maria X'}});
        expect(screen.getByRole('button', {name: /save/i})).toBeEnabled();

        // Clearing a field keeps the form dirty — Save stays enabled; validation blocks submit
        fireEvent.change(getFirstNameInput(), {target: {value: ''}});
        expect(screen.getByRole('button', {name: /save/i})).toBeEnabled();

        fireEvent.click(screen.getByRole('button', {name: /save/i}));

        await waitFor(() => {
            expect(screen.getByText('First name is required')).toBeInTheDocument();
        });
        expect(onSubmit).not.toHaveBeenCalled();
    });

    test('edit mode Save stays disabled on valid untouched form; dirtying enables and submits', async () => {
        const onSubmit = vi.fn();
        renderDialog({staff: editStaff, onDelete: vi.fn(), onSubmit});

        // Zero changes — valid form but Save is dirty-gated off
        const saveButton = screen.getByRole('button', {name: /save/i});
        expect(saveButton).toBeDisabled();

        // Dirty a field — Save unlocks and submit passes validation
        fireEvent.change(getLastNameInput(), {target: {value: 'Schmidt-X'}});
        expect(screen.getByRole('button', {name: /save/i})).toBeEnabled();

        fireEvent.click(screen.getByRole('button', {name: /save/i}));

        await waitFor(() => {
            expect(onSubmit).toHaveBeenCalledTimes(1);
        });
        expect(onSubmit).toHaveBeenCalledWith(
            expect.objectContaining({
                firstName: 'Maria',
                lastName: 'Schmidt-X',
                email: 'maria@luminus.org',
                role: 'manager',
                venueIds: ['venue-1'],
                isActive: true,
            })
        );
    });

    test('edit mode pristine Save click is a no-op', () => {
        const onSubmit = vi.fn();
        renderDialog({staff: editStaff, onDelete: vi.fn(), onSubmit});
        const saveButton = screen.getByRole('button', {name: /save/i});
        expect(saveButton).toBeDisabled();
        fireEvent.click(saveButton);
        expect(onSubmit).not.toHaveBeenCalled();
        expect(screen.getByRole('button', {name: /save/i})).toBeDisabled();
    });

    test('refetch with same staff id does not clobber unsaved edits (open-effect guard)', () => {
        const onSubmit = vi.fn();
        const view = renderDialog({staff: editStaff, onDelete: vi.fn(), onSubmit});

        // Dirty lastName — Save unlocks
        fireEvent.change(getLastNameInput(), {target: {value: 'Schmidt-X'}});
        expect(screen.getByRole('button', {name: /save/i})).toBeEnabled();

        // Simulate users-query refetch: StaffPage re-derives a NEW StaffMember
        // object with identical content (staffMembers.find(...) inside a memo
        // rebuilt when the users query refetches). Object identity changed,
        // target id did not — the effect must NOT re-populate the form.
        view.rerender(
            <ThemeProvider>
                <CreateStaffDialog
                    {...defaultProps}
                    open={true}
                    staff={{...editStaff}}
                    onDelete={vi.fn()}
                    onSubmit={onSubmit}
                />
            </ThemeProvider>
        );

        // Unsaved edits preserved — NOT wiped by re-population
        expect(getLastNameInput()).toHaveValue('Schmidt-X');
        // Save stays enabled — NOT re-locked by a fresh snapshot capture
        expect(screen.getByRole('button', {name: /save/i})).toBeEnabled();
    });

    test('each dirty field individually enables Save', async () => {
        const dirtyActions: Array<() => void | Promise<void>> = [
            () => fireEvent.change(getFirstNameInput(), {target: {value: 'Maria X'}}),
            () => fireEvent.change(getLastNameInput(), {target: {value: 'Schmidt X'}}),
            () => fireEvent.change(getPhoneInput(), {target: {value: '+1 (555) 999-0000'}}),
            async () => {
                fireEvent.mouseDown(screen.getByLabelText(/^role/i));
                fireEvent.click(within(await screen.findByRole('listbox', {hidden: true})).getByText('Hostess'));
            },
            () => toggleVenue('Luminus Downtown'),
            () => fireEvent.click(screen.getByRole('switch')),
        ];

        for (const dirtyAction of dirtyActions) {
            const view = renderDialog({staff: editStaff, onDelete: vi.fn()});
            expect(screen.getByRole('button', {name: /save/i})).toBeDisabled();

            await dirtyAction();

            expect(screen.getByRole('button', {name: /save/i})).toBeEnabled();
            view.unmount();
        }
    });

    test('edit mode renders only edit-mode controls (single Delete, no Reset/password)', () => {
        renderDialog({staff: editStaff, onDelete: vi.fn()});

        expect(screen.queryByLabelText(/^password/i)).toBeNull();

        // Exactly one Delete trigger — desktop/mobile duplicate-Delete split is gone
        expect(screen.getAllByRole('button', {name: /^delete$/i})).toHaveLength(1);

        // Reset is a create-mode-only control; absent in edit mode
        expect(screen.queryByText('Reset')).not.toBeInTheDocument();
    });

    test('reopening edit dialog resets pristine state', () => {
        const view = renderDialog({staff: editStaff, onDelete: vi.fn()});

        expect(screen.getByRole('button', {name: /save/i})).toBeDisabled();

        fireEvent.change(getFirstNameInput(), {target: {value: 'Maria X'}});
        expect(screen.getByRole('button', {name: /save/i})).toBeEnabled();

        // Close transition: staff becomes undefined — mode stays pinned to edit
        view.rerender(
            <ThemeProvider>
                <CreateStaffDialog
                    {...defaultProps}
                    open={false}
                    staff={undefined}
                    onDelete={vi.fn()}
                />
            </ThemeProvider>
        );

        // Reopen with the same staff — snapshot re-captured, pristine again
        view.rerender(
            <ThemeProvider>
                <CreateStaffDialog {...defaultProps} open={true} staff={editStaff} onDelete={vi.fn()} />
            </ThemeProvider>
        );

        expect(screen.getByRole('button', {name: /save/i})).toBeDisabled();
    });

    test('edit→add reopen resets snapshot and create gating', () => {
        const view = renderDialog({staff: editStaff, onDelete: vi.fn()});
        expect(screen.getByRole('button', {name: /save/i})).toBeDisabled();

        // Close transition
        view.rerender(
            <ThemeProvider>
                <CreateStaffDialog {...defaultProps} open={false} staff={undefined} />
            </ThemeProvider>
        );

        // Reopen in ADD mode — snapshot cleared, create presence gate active
        view.rerender(
            <ThemeProvider>
                <CreateStaffDialog {...defaultProps} open={true} staff={undefined} />
            </ThemeProvider>
        );

        expect(screen.getByText('Create New User')).toBeInTheDocument();
        const createButton = screen.getByRole('button', {name: /create/i});
        expect(createButton).toBeInTheDocument();
        expect(createButton).toBeDisabled();
    });

    test('reverting a change to original re-disables Save', () => {
        renderDialog({staff: editStaff, onDelete: vi.fn()});

        const saveButton = screen.getByRole('button', {name: /save/i});
        expect(saveButton).toBeDisabled();

        fireEvent.change(getFirstNameInput(), {target: {value: 'Maria X'}});
        expect(screen.getByRole('button', {name: /save/i})).toBeEnabled();

        fireEvent.change(getFirstNameInput(), {target: {value: 'Maria'}});
        expect(screen.getByRole('button', {name: /save/i})).toBeDisabled();
    });

    test('close transition keeps Save disabled when pristine', () => {
        const view = renderDialog({staff: editStaff, onDelete: vi.fn()});

        expect(screen.getByRole('button', {name: /save/i})).toBeDisabled();

        view.rerender(
            <ThemeProvider>
                <CreateStaffDialog
                    {...defaultProps}
                    open={false}
                    staff={undefined}
                    onDelete={vi.fn()}
                />
            </ThemeProvider>
        );

        // Mode still pinned to edit during exit transition — Save stays disabled
        expect(screen.getByText('Edit User')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /save/i})).toBeDisabled();
    });

    test('calls onSubmit with correct data on valid submit', async () => {
        const onSubmit = vi.fn();
        renderDialog({onSubmit});

        fireEvent.change(getFirstNameInput(), {target: {value: 'John'}});
        fireEvent.change(getLastNameInput(), {target: {value: 'Doe'}});

        // Email input: need to find by label text
        const emailInput = screen.getByLabelText(/^email/i) as HTMLInputElement;
        fireEvent.change(emailInput, {target: {value: 'john.doe'}});

        fireEvent.change(getPasswordInput(), {target: {value: 'password123'}});

        // Select role
        const roleSelect = screen.getByLabelText(/^role/i);
        fireEvent.mouseDown(roleSelect);
        const roleListbox = await screen.findByRole('listbox', {hidden: true});
        fireEvent.click(within(roleListbox).getByText('Manager'));

        // Select venue via card click
        toggleVenue('Luminus Vienna');

        fireEvent.click(screen.getByRole('button', {name: /create/i}));

        await waitFor(() => {
            expect(onSubmit).toHaveBeenCalledWith(
                expect.objectContaining({
                    firstName: 'John',
                    lastName: 'Doe',
                    email: 'john.doe@luminus.org',
                    password: 'password123',
                    role: 'manager',
                    venueIds: ['venue-1'],
                })
            );
        });
    });

    test('validates email format', async () => {
        renderDialog();

        // Fill all fields with invalid email
        await fillAllFields();
        const emailInput = screen.getByLabelText(/^email/i) as HTMLInputElement;
        fireEvent.change(emailInput, {target: {value: 'invalid email!'}});

        fireEvent.click(screen.getByRole('button', {name: /create/i}));

        await waitFor(() => {
            expect(screen.getByText(INVALID_LOGIN)).toBeInTheDocument();
        });
    });

    test('validates password minimum length', async () => {
        renderDialog();

        // Fill all fields with short password
        await fillAllFields();
        fireEvent.change(getPasswordInput(), {target: {value: 'short'}});

        fireEvent.click(screen.getByRole('button', {name: /create/i}));

        await waitFor(() => {
            expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument();
        });
    });

    test('calls onClose and resets form on cancel', () => {
        const onClose = vi.fn();
        renderDialog({onClose});

        fireEvent.change(getFirstNameInput(), {target: {value: 'John'}});
        fireEvent.click(screen.getByText('Cancel'));

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('resets form on Reset button click', async () => {
        renderDialog();

        // Fill all fields — Create enabled, so the post-reset re-lock is observable
        await fillAllFields();
        expect(getFirstNameInput()).toHaveValue('John');
        expect(screen.getByRole('button', {name: /create/i})).toBeEnabled();

        fireEvent.click(screen.getByText('Reset'));

        expect(getFirstNameInput()).toHaveValue('');
        // Form back to INITIAL_FORM → presence gate re-closes
        expect(screen.getByRole('button', {name: /create/i})).toBeDisabled();
    });

    test('clears email error after editing field', async () => {
        renderDialog();

        // Fill all fields with an invalid email — Create button stays enabled
        // because all fields are non-empty
        await fillAllFields();
        const emailInput = screen.getByLabelText(/^email/i) as HTMLInputElement;
        fireEvent.change(emailInput, {target: {value: 'invalid!'}});
        fireEvent.click(screen.getByRole('button', {name: /create/i}));

        await waitFor(() => {
            expect(screen.getByText(INVALID_LOGIN)).toBeInTheDocument();
        });

        // Fix the email — error should clear
        fireEvent.change(emailInput, {target: {value: 'jane.doe'}});

        await waitFor(() => {
            expect(screen.queryByText(INVALID_LOGIN)).not.toBeInTheDocument();
        });
    });

    test('create button remains disabled until venue is selected', async () => {
        renderDialog();

        // Fill all fields except venue
        fireEvent.change(getFirstNameInput(), {target: {value: 'John'}});
        fireEvent.change(getLastNameInput(), {target: {value: 'Doe'}});
        const emailInput = screen.getByLabelText(/^email/i) as HTMLInputElement;
        fireEvent.change(emailInput, {target: {value: 'john.doe'}});
        fireEvent.change(getPasswordInput(), {target: {value: 'password123'}});
        fireEvent.mouseDown(screen.getByLabelText(/^role/i));
        const roleListbox = await screen.findByRole('listbox', {hidden: true});
        fireEvent.click(within(roleListbox).getByText('Manager'));

        // No venue selected → disabled
        expect(screen.getByRole('button', {name: /create/i})).toBeDisabled();

        // Select venue via card click → enabled
        toggleVenue('Luminus Vienna');

        expect(screen.getByRole('button', {name: /create/i})).toBeEnabled();
    });

    test('does not let the own account or the main owner be turned off, but lets one that is off be turned on', () => {
        const dialog = (staff: StaffMember) => <ThemeProvider><CreateStaffDialog {...defaultProps} staff={staff} activeLocked /></ThemeProvider>;
        const {unmount} = render(dialog(editStaff));
        expect(screen.getByRole('switch')).toBeDisabled();
        unmount();

        render(dialog({...editStaff, status: 'disabled'}));
        expect(screen.getByRole('switch')).toBeEnabled();
    });

    test('toggling the Active switch updates the form state', () => {
        renderDialog();

        const activeSwitch = screen.getByRole('switch');
        expect(activeSwitch).toBeChecked();

        fireEvent.click(activeSwitch);
        expect(activeSwitch).not.toBeChecked();
    });

    test('clears password error after editing field to valid length', async () => {
        renderDialog();

        // Fill all fields with short password — presence gate passes, submit surfaces format error
        await fillAllFields();
        fireEvent.change(getPasswordInput(), {target: {value: 'short'}});
        fireEvent.click(screen.getByRole('button', {name: /create/i}));

        await waitFor(() => {
            expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument();
        });

        // Fix the password — error should clear on next edit
        fireEvent.change(getPasswordInput(), {target: {value: 'password123'}});

        await waitFor(() => {
            expect(screen.queryByText('Password must be at least 8 characters')).not.toBeInTheDocument();
        });
    });

    test('touched select/switch only clear own errors, not unrelated ones', async () => {
        renderDialog();

        // Fill all fields with invalid email — submit surfaces email format error
        await fillAllFields();
        const emailInput = screen.getByLabelText(/^email/i) as HTMLInputElement;
        fireEvent.change(emailInput, {target: {value: 'invalid email!'}});
        fireEvent.click(screen.getByRole('button', {name: /create/i}));
        await waitFor(() => {
            expect(screen.getByText(INVALID_LOGIN)).toBeInTheDocument();
        });

        // Touch switch (touched branch executes delete on isActive error — no-op)
        const activeSwitch = screen.getByRole('switch');
        fireEvent.click(activeSwitch);
        expect(activeSwitch).not.toBeChecked();

        // Email error persists — touched branches only clear their own field's error
        expect(screen.getByText(INVALID_LOGIN)).toBeInTheDocument();
    });

    test('delete flow: Delete button opens confirm and Delete calls onDelete', async () => {
        const onDelete = vi.fn();
        renderDialog({staff: editStaff, onDelete});

        fireEvent.click(screen.getByRole('button', {name: /^delete$/i}));

        const confirmDialog = screen.getByRole('dialog', {name: 'Delete User?'});
        expect(within(confirmDialog).getByText(/Are you sure you want to delete user Maria Schmidt/)).toBeInTheDocument();

        fireEvent.click(within(confirmDialog).getByText('Delete'));

        expect(onDelete).toHaveBeenCalledTimes(1);
        // MUI keeps the dialog mounted during its exit transition — wait for removal
        await waitFor(() => {
            expect(screen.queryByRole('dialog', {name: 'Delete User?'})).not.toBeInTheDocument();
        });
    });

    test('delete flow: Cancel closes the confirm dialog without deleting', async () => {
        const onDelete = vi.fn();
        renderDialog({staff: editStaff, onDelete});

        fireEvent.click(screen.getByRole('button', {name: /^delete$/i}));
        const confirmDialog = screen.getByRole('dialog', {name: 'Delete User?'});

        fireEvent.click(within(confirmDialog).getByText('Cancel'));

        expect(onDelete).not.toHaveBeenCalled();
        // MUI keeps the dialog mounted during its exit transition — wait for removal
        await waitFor(() => {
            expect(screen.queryByRole('dialog', {name: 'Delete User?'})).not.toBeInTheDocument();
        });
    });

    test('shows Deleting label and disables delete trigger while isDeleting', () => {
        renderDialog({staff: editStaff, onDelete: vi.fn(), isDeleting: true});

        // Single action-row Delete button shows the in-flight label and is locked
        expect(screen.getByRole('button', {name: /deleting/i})).toBeDisabled();
    });

    test('disables buttons when isSubmitting is true', () => {
        renderDialog({isSubmitting: true});

        expect(screen.getByRole('button', {name: /saving/i})).toBeDisabled();
        expect(screen.getByText('Cancel').closest('button')).toBeDisabled();
        expect(screen.getByText('Reset').closest('button')).toBeDisabled();
    });

    test('shows the role of a venue owner who is being edited', () => {
        renderDialog({staff: {...editStaff, role: 'venue_owner'}});

        expect(screen.getByLabelText(/^role/i)).toHaveTextContent('Venue Owner');
    });

    test('renders limited role options (no Venue Owner)', () => {
        renderDialog();

        fireEvent.mouseDown(screen.getByLabelText(/^role/i));

        expect(screen.queryByText('Venue Owner')).not.toBeInTheDocument();
        expect(screen.getByText('Manager')).toBeInTheDocument();
        expect(screen.getByText('Hostess')).toBeInTheDocument();
        expect(screen.getByText('Staff')).toBeInTheDocument();
    });

    test('venue card toggles via keyboard (Enter and Space)', async () => {
        renderDialog();
        openVenues();

        const card = screen.getByRole('checkbox', {name: 'Luminus Vienna'});
        expect(card).toHaveAttribute('aria-checked', 'false');

        // Space toggles on
        fireEvent.keyDown(card, {key: ' '});
        expect(card).toHaveAttribute('aria-checked', 'true');

        // Enter toggles off
        fireEvent.keyDown(card, {key: 'Enter'});
        expect(card).toHaveAttribute('aria-checked', 'false');
    });

    test.each(['create', 'edit'] as const)('shows plain venue names before their checkboxes in stacked %s rows', (mode) => {
        renderDialog(mode === 'edit' ? {staff: editStaff, onDelete: vi.fn()} : {});
        openVenues();

        const rows = ['Luminus Vienna', 'Luminus Downtown', 'Luminus Rooftop'].map((name) => {
            const row = screen.getByRole('checkbox', {name});
            const label = within(row).getByText(name);
            const checkbox = row.querySelector('input[type="checkbox"]')!;

            expect(row).not.toHaveClass('MuiPaper-root');
            expect(label.compareDocumentPosition(checkbox) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
            return row;
        });

        const grid = rows[0]!.parentElement!;
        expect(getComputedStyle(grid).display).toBe('grid');
        expect(getComputedStyle(rows[0]!).gridTemplateColumns).toBe('subgrid');
        expect(rows[1]?.parentElement).toBe(rows[0]?.parentElement);
        expect(rows[2]?.parentElement).toBe(rows[0]?.parentElement);
    });

    test('venue card has accessible name from venue name', () => {
        renderDialog();
        openVenues();

        expect(screen.getByRole('checkbox', {name: 'Luminus Vienna'})).toBeInTheDocument();
        expect(screen.getByRole('checkbox', {name: 'Luminus Downtown'})).toBeInTheDocument();
        expect(screen.getByRole('checkbox', {name: 'Luminus Rooftop'})).toBeInTheDocument();
    });

    test('keeps the venue list folded and names the chosen venues on its heading', () => {
        renderDialog({staff: {...editStaff, venueIds: ['venue-1', 'venue-2']}, onDelete: vi.fn()});

        expect(screen.queryByRole('checkbox', {name: 'Luminus Rooftop'})).not.toBeInTheDocument();
        expect(screen.getByRole('button', {name: /^venues/i})).toHaveTextContent('Luminus Vienna, Luminus Downtown');

        toggleVenue('Luminus Rooftop');
        expect(screen.getByRole('button', {name: /^venues/i})).toHaveTextContent('Luminus Vienna, Luminus Downtown, Luminus Rooftop');
    });

    test('empty venues in create mode shows hint and keeps Create disabled', () => {
        renderDialog({venues: []});

        // Hint explains why the gate is locked — no silent dead end
        expect(screen.getByText('No venues yet — create a venue first.')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /create/i})).toBeDisabled();
    });

    test('venues query error shows distinct message, not empty-state hint', () => {
        // venues is undefined (query error) + venuesError flag — must NOT say
        // "No venues yet"; distinct failure message required, Create stays blocked.
        renderDialog({venues: undefined, venuesError: true});

        expect(screen.getByText("Couldn't load venues — try again.")).toBeInTheDocument();
        expect(screen.queryByText('No venues yet — create a venue first.')).not.toBeInTheDocument();
        expect(screen.getByRole('button', {name: /create/i})).toBeDisabled();
    });

    test('venues query error shows distinct message in edit mode too', () => {
        renderDialog({staff: editStaff, onDelete: vi.fn(), venues: undefined, venuesError: true});

        expect(screen.getByText("Couldn't load venues — try again.")).toBeInTheDocument();
        expect(screen.queryByText('No venues yet — create a venue first.')).not.toBeInTheDocument();
    });

    test('venues query error message absent when venues load fine', () => {
        renderDialog();

        expect(screen.queryByText("Couldn't load venues — try again.")).not.toBeInTheDocument();
    });

    test('no venues-empty hint when venues exist', () => {
        renderDialog();

        expect(screen.queryByText('No venues yet — create a venue first.')).not.toBeInTheDocument();
    });

    test('no venues-empty hint in edit mode with venues available', () => {
        renderDialog({staff: editStaff, onDelete: vi.fn()});

        expect(screen.queryByText('No venues yet — create a venue first.')).not.toBeInTheDocument();
    });

    test('empty venues hint shows in edit mode too when no venues exist', () => {
        // Venue cards are used in both modes — empty hint is mode-agnostic
        renderDialog({staff: editStaff, onDelete: vi.fn(), venues: []});

        expect(screen.getByText('No venues yet — create a venue first.')).toBeInTheDocument();
    });

    test('selects multiple venues and submits them as an array', async () => {
        const onSubmit = vi.fn();
        renderDialog({onSubmit});

        fireEvent.change(getFirstNameInput(), {target: {value: 'John'}});
        fireEvent.change(getLastNameInput(), {target: {value: 'Doe'}});
        const emailInput = screen.getByLabelText(/^email/i) as HTMLInputElement;
        fireEvent.change(emailInput, {target: {value: 'john.doe'}});
        fireEvent.change(getPasswordInput(), {target: {value: 'password123'}});
        fireEvent.mouseDown(screen.getByLabelText(/^role/i));
        fireEvent.click(within(await screen.findByRole('listbox', {hidden: true})).getByText('Manager'));

        // Select two venues
        toggleVenue('Luminus Vienna');
        toggleVenue('Luminus Rooftop');

        fireEvent.click(screen.getByRole('button', {name: /create/i}));

        await waitFor(() => {
            expect(onSubmit).toHaveBeenCalledWith(
                expect.objectContaining({
                    venueIds: ['venue-1', 'venue-3'],
                })
            );
        });
    });

    test('submits venueIds in sorted order regardless of click order', async () => {
        const onSubmit = vi.fn();
        renderDialog({onSubmit});

        fireEvent.change(getFirstNameInput(), {target: {value: 'John'}});
        fireEvent.change(getLastNameInput(), {target: {value: 'Doe'}});
        const emailInput = screen.getByLabelText(/^email/i) as HTMLInputElement;
        fireEvent.change(emailInput, {target: {value: 'john.doe'}});
        fireEvent.change(getPasswordInput(), {target: {value: 'password123'}});
        fireEvent.mouseDown(screen.getByLabelText(/^role/i));
        fireEvent.click(within(await screen.findByRole('listbox', {hidden: true})).getByText('Manager'));

        // Click Rooftop (venue-3) FIRST, then Vienna (venue-1) — written array must be sorted
        toggleVenue('Luminus Rooftop');
        toggleVenue('Luminus Vienna');

        fireEvent.click(screen.getByRole('button', {name: /create/i}));

        await waitFor(() => {
            expect(onSubmit).toHaveBeenCalledWith(
                expect.objectContaining({
                    venueIds: ['venue-1', 'venue-3'],
                })
            );
        });
    });

    test('deselecting a venue removes it from the selection', async () => {
        const onSubmit = vi.fn();
        renderDialog({onSubmit});

        fireEvent.change(getFirstNameInput(), {target: {value: 'John'}});
        fireEvent.change(getLastNameInput(), {target: {value: 'Doe'}});
        const emailInput = screen.getByLabelText(/^email/i) as HTMLInputElement;
        fireEvent.change(emailInput, {target: {value: 'john.doe'}});
        fireEvent.change(getPasswordInput(), {target: {value: 'password123'}});
        fireEvent.mouseDown(screen.getByLabelText(/^role/i));
        fireEvent.click(within(await screen.findByRole('listbox', {hidden: true})).getByText('Manager'));

        // Select then deselect
        toggleVenue('Luminus Vienna');
        toggleVenue('Luminus Vienna');

        // All venues deselected → create gate re-locks
        expect(screen.getByRole('button', {name: /create/i})).toBeDisabled();
    });

    test('submit surfaces at-least-one-venue validation when all venues deselected', async () => {
        const onSubmit = vi.fn();
        renderDialog({staff: editStaff, onDelete: vi.fn(), onSubmit});

        // Deselect the only assigned venue — form becomes dirty (Save enabled)
        toggleVenue('Luminus Vienna');
        const saveButton = screen.getByRole('button', {name: /save/i});
        expect(saveButton).toBeEnabled();

        // Submit — array-empty validation blocks the mutation and surfaces the error
        fireEvent.click(saveButton);

        await waitFor(() => {
            expect(screen.getByText('At least one venue is required')).toBeInTheDocument();
        });
        expect(onSubmit).not.toHaveBeenCalled();

        // Re-selecting a venue clears the touched venue error
        toggleVenue('Luminus Vienna');

        await waitFor(() => {
            expect(screen.queryByText('At least one venue is required')).not.toBeInTheDocument();
        });
    });

    test('edit mode pre-populates multiple venue cards; deselect dirties, reselect restores pristine', () => {
        const multiVenueStaff: StaffMember = {...editStaff, venueIds: ['venue-1', 'venue-2']};
        renderDialog({staff: multiVenueStaff, onDelete: vi.fn()});
        openVenues();

        // Both pre-assigned venues check in on open; the unassigned card stays unchecked
        expect(screen.getByRole('checkbox', {name: 'Luminus Vienna'})).toHaveAttribute('aria-checked', 'true');
        expect(screen.getByRole('checkbox', {name: 'Luminus Downtown'})).toHaveAttribute('aria-checked', 'true');
        expect(screen.getByRole('checkbox', {name: 'Luminus Rooftop'})).toHaveAttribute('aria-checked', 'false');

        // Pristine multi-venue snapshot — Save disabled
        const saveButton = screen.getByRole('button', {name: /save/i});
        expect(saveButton).toBeDisabled();

        // Deselect one assigned venue → dirty → Save enables
        toggleVenue('Luminus Downtown');
        expect(screen.getByRole('checkbox', {name: 'Luminus Downtown'})).toHaveAttribute('aria-checked', 'false');
        expect(screen.getByRole('button', {name: /save/i})).toBeEnabled();

        // Reselect → matches the original snapshot again → Save re-disables
        toggleVenue('Luminus Downtown');
        expect(screen.getByRole('checkbox', {name: 'Luminus Downtown'})).toHaveAttribute('aria-checked', 'true');
        expect(screen.getByRole('button', {name: /save/i})).toBeDisabled();
    });

    test('shows the login that will be made, and makes exactly that one', async () => {
        const onSubmit = vi.fn();
        renderDialog({onSubmit, loginDomain: 'retro.org'});
        await fillAllFields();

        expect(screen.getByText('Logs in as john.doe@retro.org')).toBeInTheDocument();

        // The whole address, typed with a capital letter as phones do.
        fireEvent.change(screen.getByLabelText(/^email/i), {target: {value: ' John.Doe@retro.org '}});
        expect(screen.getByText('Logs in as john.doe@retro.org')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', {name: /create/i}));

        await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({email: 'john.doe@retro.org'})));
    });

    test.each(['john@gmail.com', 'john doe', 'john.', 'јован'])('does not make a login that could never log in: "%s"', async (typed) => {
        const onSubmit = vi.fn();
        renderDialog({onSubmit, loginDomain: 'retro.org'});
        await fillAllFields();
        fireEvent.change(screen.getByLabelText(/^email/i), {target: {value: typed}});
        fireEvent.click(screen.getByRole('button', {name: /create/i}));

        expect(await screen.findByText(INVALID_LOGIN)).toBeInTheDocument();
        expect(onSubmit).not.toHaveBeenCalled();
    });

    test('makes no login while the ending is unknown, and says why when it cannot be loaded', async () => {
        renderDialog({loginDomain: undefined, loginDomainError: true});
        await fillAllFields();

        expect(screen.getByRole('button', {name: /create/i})).toBeDisabled();
        expect(screen.getByText(/ending of the login could not be loaded/)).toBeInTheDocument();
    });

    test('saves other changes of a colleague without knowing the ending, and keeps their login', async () => {
        const onSubmit = vi.fn();
        renderDialog({onSubmit, staff: editStaff, loginDomain: undefined});
        fireEvent.change(getLastNameInput(), {target: {value: 'Huber'}});
        fireEvent.click(screen.getByRole('button', {name: /save/i}));

        await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({lastName: 'Huber', email: 'maria@luminus.org'})));
    });

    test('keeps edit mode during close transition (no "Create New User" flash)', () => {
        // Open dialog in EDIT mode (staff provided)
        const view = renderDialog({staff: editStaff, onDelete: vi.fn()});

        expect(screen.getByText('Edit User')).toBeInTheDocument();
        expect(screen.queryByText('Create New User')).not.toBeInTheDocument();

        // Parent navigates away on close: open flips to false while `staff`
        // becomes undefined mid exit-animation — mode must stay pinned to edit
        view.rerender(
            <ThemeProvider>
                <CreateStaffDialog
                    {...defaultProps}
                    open={false}
                    staff={undefined}
                    onDelete={vi.fn()}
                />
            </ThemeProvider>
        );

        const dialog = screen.getByRole('dialog');
        expect(within(dialog).getByText('Edit User')).toBeInTheDocument();
        expect(within(dialog).queryByText('Create New User')).not.toBeInTheDocument();
    });

    test('re-opening in add mode after close initializes create mode', () => {
        // Open in EDIT mode first
        const view = renderDialog({staff: editStaff, onDelete: vi.fn()});
        expect(screen.getByText('Edit User')).toBeInTheDocument();

        // Close transition: staff becomes undefined — mode stays edit (pinned)
        view.rerender(
            <ThemeProvider>
                <CreateStaffDialog {...defaultProps} open={false} staff={undefined} />
            </ThemeProvider>
        );
        expect(screen.getByText('Edit User')).toBeInTheDocument();

        // Re-open in ADD mode (staff undefined) — must reset to create mode
        view.rerender(
            <ThemeProvider>
                <CreateStaffDialog {...defaultProps} open={true} staff={undefined} />
            </ThemeProvider>
        );

        expect(screen.getByText('Create New User')).toBeInTheDocument();
        expect(screen.queryByText('Edit User')).not.toBeInTheDocument();
    });

    test('confirm dialog closes via Escape without calling onDelete', async () => {
        const onDelete = vi.fn();
        renderDialog({staff: editStaff, onDelete});

        fireEvent.click(screen.getByRole('button', {name: /^delete$/i}));
        const confirmDialog = screen.getByRole('dialog', {name: 'Delete User?'});

        fireEvent.keyDown(confirmDialog, {key: 'Escape'});

        expect(onDelete).not.toHaveBeenCalled();
        await waitFor(() => {
            expect(screen.queryByRole('dialog', {name: 'Delete User?'})).not.toBeInTheDocument();
        });
    });

    describe('phone number field', () => {
        test('given create mode, when rendered, then Phone Number sits left of Role in equal half-width cells with no validation affordances', () => {
            renderDialog();

            const phoneInput = getPhoneInput();
            expect(phoneInput).toHaveAttribute('placeholder', 'Enter number...');
            expect(phoneInput).toHaveAttribute('type', 'tel');
            expect(phoneInput).not.toBeRequired();
            expect(phoneInput).not.toHaveAttribute('aria-invalid', 'true');
            expect(phoneInput.closest('.MuiTextField-root')).not.toHaveClass('Mui-error');

            const phoneGrid = phoneInput.closest('.MuiGrid-root');
            const roleGrid = screen.getByLabelText(/^role/i).closest('.MuiGrid-root');
            expect(phoneGrid).toHaveClass('MuiGrid-grid-xs-6');
            expect(roleGrid).toHaveClass('MuiGrid-grid-xs-6');
            expect(phoneGrid?.parentElement).toBe(roleGrid?.parentElement);
            expect(Array.from(phoneGrid?.parentElement?.children ?? [])).toEqual([phoneGrid, roleGrid]);
        });

        test('given a submitting dialog, when rendered, then the phone input is disabled', () => {
            renderDialog({isSubmitting: true});

            expect(getPhoneInput()).toBeDisabled();
        });

        test.each(['', '   ', 'call me', '555+1234567', '123456', '1234567890123456'])(
            'given blank or invalid phone %j, when submitted, then null is sent without gating or an inline error',
            async (phone) => {
                const onSubmit = vi.fn();
                const view = renderDialog({onSubmit});

                await fillAllFields();
                fireEvent.change(getPhoneInput(), {target: {value: phone}});
                expect(screen.getByRole('button', {name: /create/i})).toBeEnabled();

                fireEvent.click(screen.getByRole('button', {name: /create/i}));

                await waitFor(() => {
                    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({phoneNumber: null}));
                });
                expect(getPhoneInput()).not.toHaveAttribute('aria-invalid', 'true');
                expect(getPhoneInput().closest('.MuiTextField-root')).not.toHaveClass('Mui-error');
                view.unmount();
            }
        );

        test('given a valid formatted phone with surrounding spaces, when submitted, then the trimmed original is sent', async () => {
            const onSubmit = vi.fn();
            renderDialog({onSubmit});

            await fillAllFields();
            fireEvent.change(getPhoneInput(), {target: {value: '  +1 (555) 123-4567  '}});
            fireEvent.click(screen.getByRole('button', {name: /create/i}));

            await waitFor(() => {
                expect(onSubmit).toHaveBeenCalledWith(
                    expect.objectContaining({phoneNumber: '+1 (555) 123-4567'})
                );
            });
        });

        test('given an existing phone number, when edit opens, then the input is pre-filled', () => {
            renderDialog({staff: editStaff, onDelete: vi.fn()});

            expect(getPhoneInput()).toHaveValue('+1 (555) 000-0000');
            expect(screen.getByRole('button', {name: /save/i})).toBeDisabled();
        });

        test.each([null, undefined] as const)(
            'given a null or missing legacy phone %s, when edit opens, then the input is empty and never shows "null"',
            (phoneNumber) => {
                const {phoneNumber: _original, ...legacyStaff} = editStaff;
                renderDialog({
                    staff: {...legacyStaff, ...(phoneNumber === null ? {phoneNumber: null} : {})} as StaffMember,
                    onDelete: vi.fn(),
                });

                expect(getPhoneInput()).toHaveValue('');
                expect(screen.getByRole('dialog')).not.toHaveTextContent('null');
            }
        );

        test('given a phone-only change, when reverted, then Save re-disables', () => {
            renderDialog({staff: editStaff, onDelete: vi.fn()});
            const saveButton = screen.getByRole('button', {name: /save/i});

            fireEvent.change(getPhoneInput(), {target: {value: '+1 (555) 999-0000'}});
            expect(saveButton).toBeEnabled();

            fireEvent.change(getPhoneInput(), {target: {value: '+1 (555) 000-0000'}});
            expect(saveButton).toBeDisabled();
        });

        test('given a cleared phone number, when saved, then null is emitted', async () => {
            const onSubmit = vi.fn();
            renderDialog({staff: editStaff, onDelete: vi.fn(), onSubmit});

            fireEvent.change(getPhoneInput(), {target: {value: ''}});
            fireEvent.click(screen.getByRole('button', {name: /save/i}));

            await waitFor(() => {
                expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({phoneNumber: null}));
            });
        });

        test('given a refetch with the same staff id, when editing the phone, then the unsaved value survives', () => {
            const view = renderDialog({staff: editStaff, onDelete: vi.fn()});

            fireEvent.change(getPhoneInput(), {target: {value: '+1 (555) 777-0000'}});
            expect(screen.getByRole('button', {name: /save/i})).toBeEnabled();

            view.rerender(
                <ThemeProvider>
                    <CreateStaffDialog
                        {...defaultProps}
                        open={true}
                        staff={{...editStaff, phoneNumber: '+1 (555) 111-1111'}}
                        onDelete={vi.fn()}
                    />
                </ThemeProvider>
            );

            expect(getPhoneInput()).toHaveValue('+1 (555) 777-0000');
            expect(screen.getByRole('button', {name: /save/i})).toBeEnabled();
        });

        test('given edit mode, when rendered, then the action set stays Delete/Cancel/Save without Reset', () => {
            renderDialog({staff: editStaff, onDelete: vi.fn()});

            expect(screen.getAllByRole('button', {name: /^delete$/i})).toHaveLength(1);
            expect(screen.getByRole('button', {name: /^cancel$/i})).toBeInTheDocument();
            expect(screen.getByRole('button', {name: /^save$/i})).toBeInTheDocument();
            expect(screen.queryByRole('button', {name: /^reset$/i})).not.toBeInTheDocument();
        });
    });

    test('pressing Enter in a field submits the filled form', async () => {
        const onSubmit = vi.fn();
        renderDialog({onSubmit});
        await fillAllFields();

        fireEvent.submit(getFirstNameInput().closest('form')!);

        expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({firstName: 'John', email: 'john.doe@luminus.org'}));
    });

    test('the login address of somebody is shown in full but cannot be changed', () => {
        renderDialog({staff: editStaff});
        const email = screen.getByLabelText(/^email/i);

        expect(email).toHaveValue('maria@luminus.org');
        expect(email).toBeDisabled();
        expect(screen.getByText(/login address/)).toBeInTheDocument();
    });

    test('someone with an address outside our domain can be edited and keeps that address', () => {
        const onSubmit = vi.fn();
        renderDialog({staff: {...editStaff, email: 'maria@example.com'}, onSubmit});

        fireEvent.change(getLastNameInput(), {target: {value: 'Huber'}});
        fireEvent.click(screen.getByRole('button', {name: /^save$/i}));

        expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({lastName: 'Huber', email: 'maria@example.com'}));
    });

    test('a delete confirmation left open does not come back when the form is opened again', async () => {
        const dialog = (open: boolean) => (
            <ThemeProvider>
                <CreateStaffDialog {...defaultProps} staff={editStaff} onDelete={vi.fn()} open={open} />
            </ThemeProvider>
        );
        const {rerender} = render(dialog(true));
        fireEvent.click(screen.getByRole('button', {name: /^delete$/i}));

        rerender(dialog(false));
        await waitFor(() => expect(screen.queryByText('Delete User?')).not.toBeInTheDocument());
        rerender(dialog(true));

        expect(screen.queryByText('Delete User?')).not.toBeInTheDocument();
    });

    describe('legacy and in-flight edge interactions', () => {
        test('given a staff member with no venueIds, when edit opens, then no venues are selected', () => {
            renderDialog({staff: {...editStaff, venueIds: undefined as unknown as string[]}, onDelete: vi.fn()});
            openVenues();

            expect(screen.getByRole('checkbox', {name: 'Luminus Vienna'})).toHaveAttribute('aria-checked', 'false');
            expect(screen.getByRole('button', {name: /save/i})).toBeDisabled();
        });

        test('given a submitting dialog, when venue cards receive keys, then toggles stay locked', () => {
            renderDialog({isSubmitting: true});
            openVenues();

            const card = screen.getByRole('checkbox', {name: 'Luminus Vienna'});
            fireEvent.keyDown(card, {key: 'Enter'});
            fireEvent.keyDown(card, {key: 'a'});
            fireEvent.click(card);

            expect(card).toHaveAttribute('aria-checked', 'false');
        });

        test('given an open delete confirmation, when its close icon is clicked, then no deletion occurs', async () => {
            const onDelete = vi.fn();
            renderDialog({staff: editStaff, onDelete});

            fireEvent.click(screen.getByRole('button', {name: /^delete$/i}));
            const confirmDialog = screen.getByRole('dialog', {name: 'Delete User?'});
            fireEvent.click(within(confirmDialog).getByTestId('CloseIcon').closest('button')!);

            expect(onDelete).not.toHaveBeenCalled();
            await waitFor(() => {
                expect(screen.queryByRole('dialog', {name: 'Delete User?'})).not.toBeInTheDocument();
            });
        });

        test('given a submitting dialog, when Escape is pressed, then onClose stays blocked', () => {
            const onClose = vi.fn();
            renderDialog({isSubmitting: true, onClose});

            fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});

            expect(onClose).not.toHaveBeenCalled();
        });
    });

    describe('validateForm (required-field error branches)', () => {
        const completeForm = {
            firstName: 'John',
            lastName: 'Doe',
            email: 'john.doe',
            password: 'password123',
            phoneNumber: '',
            role: 'manager',
            venueIds: ['venue-1'],
            isActive: true,
        };

        test('flags each missing required field in create mode', () => {
            const errors = validateForm(
                {
                    firstName: '',
                    lastName: '',
                    email: '',
                    password: '',
                    phoneNumber: '',
                    role: '',
                    venueIds: [],
                    isActive: true,
                },
                false,
                'luminus.org'
            );

            expect(errors).toEqual({
                firstName: 'First name is required',
                lastName: 'Last name is required',
                email: 'Email is required',
                password: 'Password is required',
                role: 'Role is required',
                venueIds: 'At least one venue is required',
            });
        });

        test('flags a single cleared required field in edit mode', () => {
            const errors = validateForm(
                {...completeForm, lastName: ''},
                true,
                'luminus.org'
            );

            expect(errors.lastName).toBe('Last name is required');
        });

        test('skips all password checks in edit mode', () => {
            const errors = validateForm(
                {...completeForm, password: ''},
                true,
                'luminus.org'
            );

            expect(errors.password).toBeUndefined();
        });

        test('never produces a phone error for blank or invalid phone input', () => {
            expect(validateForm({...completeForm, phoneNumber: ''}, false, 'luminus.org').phoneNumber).toBeUndefined();
            expect(validateForm({...completeForm, phoneNumber: 'call me'}, false, 'luminus.org').phoneNumber).toBeUndefined();
        });
    });

    describe('computeEditDirty (edit dirty-gating)', () => {
        const pristineForm = {
            firstName: 'Maria',
            lastName: 'Schmidt',
            email: 'maria',
            password: '',
            phoneNumber: '+1 (555) 000-0000',
            role: 'manager' as const,
            venueIds: ['venue-1'],
            isActive: true,
        };

        test('returns false when snapshot is null (create mode or reset)', () => {
            expect(computeEditDirty(null, pristineForm, true)).toBe(false);
        });

        test('returns false when not in edit mode', () => {
            expect(computeEditDirty(pristineForm, {...pristineForm, firstName: 'Maria X'}, false)).toBe(false);
        });

        test('returns false when snapshot equals form', () => {
            expect(computeEditDirty(pristineForm, {...pristineForm}, true)).toBe(false);
        });

        test('returns true when any of the tracked fields differs', () => {
            expect(computeEditDirty(pristineForm, {...pristineForm, firstName: 'Maria X'}, true)).toBe(true);
            expect(computeEditDirty(pristineForm, {...pristineForm, lastName: 'Schmidt X'}, true)).toBe(true);
            expect(computeEditDirty(pristineForm, {...pristineForm, role: 'hostess'}, true)).toBe(true);
            expect(computeEditDirty(pristineForm, {...pristineForm, venueIds: ['venue-2']}, true)).toBe(true);
            expect(computeEditDirty(pristineForm, {...pristineForm, isActive: false}, true)).toBe(true);
        });

        test('returns true when only phoneNumber differs (tracked dirty field)', () => {
            expect(computeEditDirty(pristineForm, {...pristineForm, phoneNumber: '+1 (555) 999-0000'}, true)).toBe(true);
        });

        test('returns false when ONLY password differs (excluded from dirty fields)', () => {
            expect(computeEditDirty(pristineForm, {...pristineForm, password: 'newpassword'}, true)).toBe(false);
        });

        test('returns false when venueIds contain same ids in different order (array-aware comparison)', () => {
            expect(
                computeEditDirty(
                    {...pristineForm, venueIds: ['venue-1', 'venue-2']},
                    {...pristineForm, venueIds: ['venue-2', 'venue-1']},
                    true
                )
            ).toBe(false);
        });

        test('returns true when venueIds gains an entry', () => {
            expect(
                computeEditDirty(pristineForm, {...pristineForm, venueIds: ['venue-1', 'venue-2']}, true)
            ).toBe(true);
        });

        test('returns true when venueIds loses an entry', () => {
            expect(
                computeEditDirty(
                    {...pristineForm, venueIds: ['venue-1', 'venue-2']},
                    {...pristineForm, venueIds: ['venue-1']},
                    true
                )
            ).toBe(true);
        });
    });
});
