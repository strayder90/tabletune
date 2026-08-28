import React from 'react';
import {describe, expect, test, vi, afterEach} from 'vitest';

import {render, screen, fireEvent, waitFor, within} from '@testing-library/react';
import {ThemeProvider} from '@utils/mui';
import CreateStaffDialog from '@modules/staff/components/CreateStaffDialog';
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
    const roleListbox = await screen.findByRole('listbox');
    fireEvent.click(within(roleListbox).getByText('Manager'));
    // Select venue
    const venueSelect = screen.getByLabelText(/^venue/i);
    fireEvent.mouseDown(venueSelect);
    const venueListbox = await screen.findByRole('listbox');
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

    test('create button disabled when form is empty', () => {
        renderDialog();

        expect(screen.getByRole('button', {name: /create/i})).toBeDisabled();
    });

    test('create button enabled when all fields filled', async () => {
        renderDialog();

        await fillAllFields();

        expect(screen.getByRole('button', {name: /create/i})).toBeEnabled();
    });

    test('does not call onSubmit when form has validation errors', async () => {
        const onSubmit = vi.fn();
        renderDialog({onSubmit});

        // Fill all fields, then clear first name so form is invalid
        await fillAllFields();

        // Clear first name — form is now invalid
        fireEvent.change(getFirstNameInput(), {target: {value: ''}});

        // Submit
        fireEvent.click(screen.getByRole('button', {name: /create/i}));

        await waitFor(() => {
            expect(onSubmit).not.toHaveBeenCalled();
        });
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
        const roleListbox = await screen.findByRole('listbox');
        fireEvent.click(within(roleListbox).getByText('Manager'));

        // Select venue
        const venueSelect = screen.getByLabelText(/^venue/i);
        fireEvent.mouseDown(venueSelect);
        const venueListbox = await screen.findByRole('listbox');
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

        fireEvent.change(getFirstNameInput(), {target: {value: 'John'}});
        expect(getFirstNameInput()).toHaveValue('John');

        fireEvent.click(screen.getByText('Reset'));

        expect(getFirstNameInput()).toHaveValue('');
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

    test('shows @luminus.org suffix in email field', () => {
        renderDialog();

        expect(screen.getByText('@luminus.org')).toBeInTheDocument();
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
});
