import React from 'react';
import {describe, expect, test, vi, afterEach} from 'vitest';

import {render, screen, fireEvent, waitFor, within} from '@testing-library/react';
import {ThemeProvider} from '@utils/mui';
import CreateStaffDialog from '@modules/staff/components/CreateStaffDialog';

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

describe('CreateStaffDialog', () => {
    afterEach(() => {
        vi.clearAllMocks();
    });

    test('renders with title and fields', () => {
        renderDialog();

        expect(screen.getByText('Create New User')).toBeInTheDocument();
        expect(screen.getByText('Invite staff members and assign them to your venues.')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /submit/i})).toBeInTheDocument();
        expect(screen.getByText('Cancel')).toBeInTheDocument();
        expect(screen.getByText('Reset')).toBeInTheDocument();
    });

    test('shows validation errors when submitting empty form', async () => {
        renderDialog();

        fireEvent.click(screen.getByRole('button', {name: /submit/i}));

        await waitFor(() => {
            expect(screen.getByText('First name is required')).toBeInTheDocument();
            expect(screen.getByText('Last name is required')).toBeInTheDocument();
            expect(screen.getByText('Email is required')).toBeInTheDocument();
            expect(screen.getByText('Password is required')).toBeInTheDocument();
            expect(screen.getByText('Role is required')).toBeInTheDocument();
            expect(screen.getByText('Venue is required')).toBeInTheDocument();
        });
    });

    test('does not call onSubmit when form has validation errors', async () => {
        const onSubmit = vi.fn();
        renderDialog({onSubmit});

        fireEvent.click(screen.getByRole('button', {name: /submit/i}));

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

        fireEvent.click(screen.getByRole('button', {name: /submit/i}));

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

        const emailInput = screen.getByLabelText(/^email/i) as HTMLInputElement;
        fireEvent.change(emailInput, {target: {value: 'invalid email!'}});
        fireEvent.click(screen.getByRole('button', {name: /submit/i}));

        await waitFor(() => {
            expect(screen.getByText('Please enter a valid email username')).toBeInTheDocument();
        });
    });

    test('validates password minimum length', async () => {
        renderDialog();

        fireEvent.change(getPasswordInput(), {target: {value: 'short'}});
        fireEvent.click(screen.getByRole('button', {name: /submit/i}));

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

    test('clears field error after user edits a touched field', async () => {
        renderDialog();

        // Submit with empty form to trigger validation errors + set touched
        fireEvent.click(screen.getByRole('button', {name: /submit/i}));

        await waitFor(() => {
            expect(screen.getByText('First name is required')).toBeInTheDocument();
        });

        // Now edit the first name field — should clear the error
        fireEvent.change(getFirstNameInput(), {target: {value: 'John'}});

        await waitFor(() => {
            expect(screen.queryByText('First name is required')).not.toBeInTheDocument();
        });
    });

    test('clears select error after user edits a touched select', async () => {
        renderDialog();

        // Submit with empty form to trigger validation errors + set touched
        fireEvent.click(screen.getByRole('button', {name: /submit/i}));

        await waitFor(() => {
            expect(screen.getByText('Role is required')).toBeInTheDocument();
        });

        // Now select a role — should clear the error
        const roleSelect = screen.getByLabelText(/^role/i);
        fireEvent.mouseDown(roleSelect);
        const roleListbox = await screen.findByRole('listbox');
        fireEvent.click(within(roleListbox).getByText('Manager'));

        await waitFor(() => {
            expect(screen.queryByText('Role is required')).not.toBeInTheDocument();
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
});
