import React from 'react';
import {describe, expect, test, vi, afterEach} from 'vitest';

import {render, screen, fireEvent, waitFor, within} from '@testing-library/react';
import {ThemeProvider} from '@utils/mui';
import CreateStaffDialog, {validateForm} from '@modules/staff/components/CreateStaffDialog';
import type {StaffMember} from '@modules/staff/types';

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
};

const editStaff: StaffMember = {
    id: 'user-1',
    firstName: 'Maria',
    lastName: 'Schmidt',
    email: 'maria@luminus.org',
    role: 'manager',
    organizationId: 'org-1',
    venueId: 'venue-1',
    status: 'active',
    createdAt: '01/03/2026',
    updatedAt: '01/03/2026',
    createdBy: 'admin',
    updatedBy: 'admin',
};

function renderDialog(props: Partial<typeof defaultProps> = {}) {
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
    // Select venue
    const venueSelect = screen.getByLabelText(/^venue/i);
    fireEvent.mouseDown(venueSelect);
    const venueListbox = await screen.findByRole('listbox', {hidden: true});
    fireEvent.click(within(venueListbox).getByText('Luminus Vienna'));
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

        // Select venue → enabled
        fireEvent.mouseDown(screen.getByLabelText(/^venue/i));
        const venueListbox = await screen.findByRole('listbox', {hidden: true});
        fireEvent.click(within(venueListbox).getByText('Luminus Vienna'));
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

    test('edit mode Save stays enabled with no changes and validates cleared fields', async () => {
        const onSubmit = vi.fn();
        renderDialog({staff: editStaff, onDelete: vi.fn(), onSubmit});

        // Save must not be gated on dirty state — enabled with zero changes
        const saveButton = screen.getByRole('button', {name: /save/i});
        expect(saveButton).toBeEnabled();

        // Clear first name — form invalid; submit surfaces the required error
        fireEvent.change(getFirstNameInput(), {target: {value: ''}});
        fireEvent.click(saveButton);

        await waitFor(() => {
            expect(screen.getByText('First name is required')).toBeInTheDocument();
        });
        expect(onSubmit).not.toHaveBeenCalled();
    });

    test('edit mode Save submits a valid untouched form (no dirty gating)', async () => {
        const onSubmit = vi.fn();
        renderDialog({staff: editStaff, onDelete: vi.fn(), onSubmit});

        // Zero changes but Save is clickable — validation passes, onSubmit fires
        fireEvent.click(screen.getByRole('button', {name: /save/i}));

        await waitFor(() => {
            expect(onSubmit).toHaveBeenCalledTimes(1);
        });
        expect(onSubmit).toHaveBeenCalledWith(
            expect.objectContaining({
                firstName: 'Maria',
                lastName: 'Schmidt',
                email: 'maria@luminus.org',
                role: 'manager',
                venueId: 'venue-1',
                isActive: true,
            })
        );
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

        // Select venue
        const venueSelect = screen.getByLabelText(/^venue/i);
        fireEvent.mouseDown(venueSelect);
        const venueListbox = await screen.findByRole('listbox', {hidden: true});
        fireEvent.click(within(venueListbox).getByText('Luminus Vienna'));

        fireEvent.click(screen.getByRole('button', {name: /create/i}));

        await waitFor(() => {
            expect(onSubmit).toHaveBeenCalledWith(
                expect.objectContaining({
                    firstName: 'John',
                    lastName: 'Doe',
                    email: 'john.doe@luminus.org',
                    password: 'password123',
                    role: 'manager',
                    venueId: 'venue-1',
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
            expect(screen.getByText('Please enter a valid email username')).toBeInTheDocument();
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
            expect(screen.getByText('Please enter a valid email username')).toBeInTheDocument();
        });

        // Fix the email — error should clear
        fireEvent.change(emailInput, {target: {value: 'jane.doe'}});

        await waitFor(() => {
            expect(screen.queryByText('Please enter a valid email username')).not.toBeInTheDocument();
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

        // Select venue → enabled
        fireEvent.mouseDown(screen.getByLabelText(/^venue/i));
        const venueListbox = await screen.findByRole('listbox', {hidden: true});
        fireEvent.click(within(venueListbox).getByText('Luminus Vienna'));

        expect(screen.getByRole('button', {name: /create/i})).toBeEnabled();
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
            expect(screen.getByText('Please enter a valid email username')).toBeInTheDocument();
        });

        // Touch venue select (touched branch executes delete on venueId error — no-op, no venueId error)
        fireEvent.mouseDown(screen.getByRole('combobox', {name: /^venue/i}));
        const venueListbox = await screen.findByRole('listbox', {hidden: true});
        fireEvent.click(within(venueListbox).getByText('Luminus Downtown'));

        // Touch switch (touched branch executes delete on isActive error — no-op)
        const activeSwitch = screen.getByRole('switch');
        fireEvent.click(activeSwitch);
        expect(activeSwitch).not.toBeChecked();

        // Email error persists — touched branches only clear their own field's error
        expect(screen.getByText('Please enter a valid email username')).toBeInTheDocument();
    });

    test('delete flow: Delete User opens confirm and Yes calls onDelete', async () => {
        const onDelete = vi.fn();
        renderDialog({staff: editStaff, onDelete});

        fireEvent.click(screen.getByText('Delete User'));

        const confirmDialog = screen.getByRole('dialog', {name: 'Delete User'});
        expect(within(confirmDialog).getByText(/Are you sure you want to delete Maria Schmidt/)).toBeInTheDocument();

        fireEvent.click(within(confirmDialog).getByRole('button', {name: 'Yes'}));

        expect(onDelete).toHaveBeenCalledTimes(1);
        // MUI keeps the dialog mounted during its exit transition — wait for removal
        await waitFor(() => {
            expect(screen.queryByRole('dialog', {name: 'Delete User'})).not.toBeInTheDocument();
        });
    });

    test('delete flow: No closes the confirm dialog without deleting', async () => {
        const onDelete = vi.fn();
        renderDialog({staff: editStaff, onDelete});

        fireEvent.click(screen.getByText('Delete User'));
        const confirmDialog = screen.getByRole('dialog', {name: 'Delete User'});

        fireEvent.click(within(confirmDialog).getByRole('button', {name: 'No'}));

        expect(onDelete).not.toHaveBeenCalled();
        // MUI keeps the dialog mounted during its exit transition — wait for removal
        await waitFor(() => {
            expect(screen.queryByRole('dialog', {name: 'Delete User'})).not.toBeInTheDocument();
        });
    });

    test('shows Deleting label and disables delete confirm while isDeleting', () => {
        renderDialog({staff: editStaff, onDelete: vi.fn(), isDeleting: true});

        expect(screen.getByText('Deleting...')).toBeInTheDocument();
        expect(screen.getByText('Delete')).toBeDisabled();
    });

    test('disables buttons when isSubmitting is true', () => {
        renderDialog({isSubmitting: true});

        expect(screen.getByRole('button', {name: /saving/i})).toBeDisabled();
        expect(screen.getByText('Cancel').closest('button')).toBeDisabled();
        expect(screen.getByText('Reset').closest('button')).toBeDisabled();
    });

    test('renders limited role options (no Venue Owner)', () => {
        renderDialog();

        fireEvent.mouseDown(screen.getByLabelText(/^role/i));

        expect(screen.queryByText('Venue Owner')).not.toBeInTheDocument();
        expect(screen.getByText('Manager')).toBeInTheDocument();
        expect(screen.getByText('Hostess')).toBeInTheDocument();
        expect(screen.getByText('Staff')).toBeInTheDocument();
    });

    test('renders all venue options', () => {
        renderDialog();

        fireEvent.mouseDown(screen.getByLabelText(/^venue/i));

        expect(screen.getByText('Luminus Vienna')).toBeInTheDocument();
        expect(screen.getByText('Luminus Downtown')).toBeInTheDocument();
        expect(screen.getByText('Luminus Rooftop')).toBeInTheDocument();
    });

    test('empty venues in create mode shows hint and keeps Create disabled', () => {
        renderDialog({venues: []});

        // Hint explains why the gate is locked — no silent dead end
        expect(screen.getByText('No venues yet — create a venue first.')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /create/i})).toBeDisabled();
    });

    test('no venues-empty hint when venues exist', () => {
        renderDialog();

        expect(screen.queryByText('No venues yet — create a venue first.')).not.toBeInTheDocument();
    });

    test('no venues-empty hint in edit mode with no venues', () => {
        // Edit mode — venue select not involved in gating, hint must not appear
        renderDialog({staff: editStaff, onDelete: vi.fn(), venues: []});

        expect(screen.queryByText('No venues yet — create a venue first.')).not.toBeInTheDocument();
    });

    test('email field renders as plain input without @luminus.org adornment', async () => {
        const onSubmit = vi.fn();
        renderDialog({onSubmit});

        // Adornment text must not be rendered — plain TextField like Event Name
        expect(screen.queryByText('@luminus.org')).not.toBeInTheDocument();

        // Typing the local part still submits with the domain appended in handleSubmit
        fireEvent.change(getFirstNameInput(), {target: {value: 'John'}});
        fireEvent.change(getLastNameInput(), {target: {value: 'Doe'}});
        const emailInput = screen.getByLabelText(/^email/i) as HTMLInputElement;
        fireEvent.change(emailInput, {target: {value: 'john.doe'}});
        fireEvent.change(getPasswordInput(), {target: {value: 'password123'}});
        fireEvent.mouseDown(screen.getByLabelText(/^role/i));
        fireEvent.click(within(await screen.findByRole('listbox', {hidden: true})).getByText('Manager'));
        fireEvent.mouseDown(screen.getByLabelText(/^venue/i));
        fireEvent.click(within(await screen.findByRole('listbox', {hidden: true})).getByText('Luminus Vienna'));
        fireEvent.click(screen.getByRole('button', {name: /create/i}));

        await waitFor(() => {
            expect(onSubmit).toHaveBeenCalledWith(
                expect.objectContaining({
                    email: 'john.doe@luminus.org',
                })
            );
        });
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

        fireEvent.click(screen.getByText('Delete User'));
        const confirmDialog = screen.getByRole('dialog', {name: 'Delete User'});

        fireEvent.keyDown(confirmDialog, {key: 'Escape'});

        expect(onDelete).not.toHaveBeenCalled();
        await waitFor(() => {
            expect(screen.queryByRole('dialog', {name: 'Delete User'})).not.toBeInTheDocument();
        });
    });

    describe('validateForm (required-field error branches)', () => {
        const completeForm = {
            firstName: 'John',
            lastName: 'Doe',
            email: 'john.doe',
            password: 'password123',
            role: 'manager',
            venueId: 'venue-1',
            isActive: true,
        };

        test('flags each missing required field in create mode', () => {
            const errors = validateForm(
                {
                    firstName: '',
                    lastName: '',
                    email: '',
                    password: '',
                    role: '',
                    venueId: '',
                    isActive: true,
                },
                false
            );

            expect(errors).toEqual({
                firstName: 'First name is required',
                lastName: 'Last name is required',
                email: 'Email is required',
                password: 'Password is required',
                role: 'Role is required',
                venueId: 'Venue is required',
            });
        });

        test('flags a single cleared required field in edit mode', () => {
            const errors = validateForm(
                {...completeForm, lastName: ''},
                true
            );

            expect(errors.lastName).toBe('Last name is required');
        });

        test('skips all password checks in edit mode', () => {
            const errors = validateForm(
                {...completeForm, password: ''},
                true
            );

            expect(errors.password).toBeUndefined();
        });
    });
});
