import React from 'react';
import {describe, expect, test, vi, afterEach} from 'vitest';
import {render, screen, fireEvent, waitFor, within} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui/ThemeProvider';
import CreateVenueDialog from '@modules/venues/components/CreateVenueDialog';
import type {Venue} from '@/types/firestore';

const defaultProps = {
    open: true,
    onClose: vi.fn(),
    onSubmit: vi.fn(),
    isSubmitting: false,
    submitError: null as string | null,
    venue: undefined as Venue | undefined,
};

const editVenue: Venue = {
    id: 'v1',
    organizationId: 'org-1',
    name: 'Main',
    type: 'restaurant',
    address: '1 St',
    ownerId: 'owner-1',
    active: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
};

function renderDialog(props: Partial<typeof defaultProps> = {}) {
    return render(
        <ThemeProvider>
            <CreateVenueDialog {...defaultProps} {...props} />
        </ThemeProvider>
    );
}

describe('CreateVenueDialog', () => {
    afterEach(() => {
        vi.clearAllMocks();
    });

    test('renders with title and fields', () => {
        renderDialog();

        expect(screen.getByText('New Venue')).toBeInTheDocument();
        expect(screen.getByRole('textbox', {name: /venue name/i})).toBeInTheDocument();
        expect(screen.getByRole('textbox', {name: /address/i})).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /^create$/i})).toBeInTheDocument();
        expect(screen.getByText('Cancel')).toBeInTheDocument();
    });

    test('does not call onSubmit when form has validation errors', async () => {
        const onSubmit = vi.fn();
        renderDialog({onSubmit});

        const form = screen.getByRole('textbox', {name: /venue name/i}).closest('form')!;
        fireEvent.submit(form);

        await waitFor(() => {
            expect(onSubmit).not.toHaveBeenCalled();
        });
    });

    test('calls onSubmit with correct data on valid submit', async () => {
        const onSubmit = vi.fn();
        renderDialog({onSubmit});

        const nameInput = screen.getByRole('textbox', {name: /venue name/i});
        fireEvent.change(nameInput, {target: {value: 'The Ritz Club'}});

        const addressInput = screen.getByRole('textbox', {name: /address/i});
        fireEvent.change(addressInput, {target: {value: '123 Main Street'}});

        // Click submit button triggers form submit (React 19 + MUI9 compat)
        fireEvent.click(screen.getByRole('button', {name: /^create$/i}));

        await waitFor(() => {
            expect(onSubmit).toHaveBeenCalledWith(
                expect.objectContaining({
                    name: 'The Ritz Club',
                    type: 'nightclub',
                    address: '123 Main Street',
                })
            );
        });
    });

    test('Create is disabled when required fields are empty', () => {
        renderDialog();

        expect(screen.getByRole('button', {name: /^create$/i})).toBeDisabled();
    });

    test('Create is enabled when name and address are filled', () => {
        renderDialog();

        fireEvent.change(screen.getByRole('textbox', {name: /venue name/i}), {
            target: {value: 'The Ritz Club'},
        });
        fireEvent.change(screen.getByRole('textbox', {name: /address/i}), {
            target: {value: '123 Main Street'},
        });

        expect(screen.getByRole('button', {name: /^create$/i})).toBeEnabled();
    });

    test('Create is disabled when only name is filled', () => {
        renderDialog();

        fireEvent.change(screen.getByRole('textbox', {name: /venue name/i}), {
            target: {value: 'The Ritz Club'},
        });

        expect(screen.getByRole('button', {name: /^create$/i})).toBeDisabled();
    });

    test('shows validation error on submit attempt, not on blur', async () => {
        renderDialog();

        const nameInput = screen.getByRole('textbox', {name: /venue name/i});
        fireEvent.change(nameInput, {target: {value: "Dave's Place"}});
        fireEvent.blur(nameInput);

        // Blur should NOT trigger validation errors (mode: onSubmit default)
        expect(screen.queryByText('Only letters, numbers, and spaces allowed')).not.toBeInTheDocument();
        expect(screen.getByRole('button', {name: /^create$/i})).toBeDisabled();

        // Force form submit to trigger validation
        const form = nameInput.closest('form')!;
        fireEvent.submit(form);

        expect(await screen.findByText('Only letters, numbers, and spaces allowed')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /^create$/i})).toBeDisabled();
    });

    test('retry action on submit error re-validates and shows field errors without submitting', async () => {
        const onSubmit = vi.fn();
        renderDialog({submitError: 'Failed to create venue', onSubmit});

        const retryButton = within(screen.getByRole('alert')).getByRole('button');
        fireEvent.click(retryButton);

        expect(await screen.findByText('Name is required')).toBeInTheDocument();
        expect(onSubmit).not.toHaveBeenCalled();
    });

    test('active switch toggles its value', () => {
        renderDialog();

        const activeSwitch = screen.getByRole('switch');
        expect(activeSwitch).toBeChecked();

        fireEvent.click(activeSwitch);

        expect(screen.getByRole('switch')).not.toBeChecked();
    });

    test('type select allows changing the venue type', () => {
        renderDialog();

        fireEvent.mouseDown(screen.getByRole('combobox', {name: /venue type/i}));
        fireEvent.click(screen.getByRole('option', {name: 'Restaurant'}));

        expect(screen.getByRole('combobox', {name: /venue type/i})).toHaveTextContent('Restaurant');
    });

    test('edit mode delete flow requires confirmation before calling onDelete', () => {
        const onDelete = vi.fn();
        renderDialog({venue: editVenue, onDelete});

        fireEvent.click(screen.getByRole('button', {name: /^delete venue$/i}));
        fireEvent.click(screen.getByRole('button', {name: /^no$/i}));

        expect(onDelete).not.toHaveBeenCalled();
    });

    test('edit mode delete flow calls onDelete after confirming', () => {
        const onDelete = vi.fn();
        renderDialog({venue: editVenue, onDelete});

        fireEvent.click(screen.getByRole('button', {name: /^delete venue$/i}));
        fireEvent.click(screen.getByRole('button', {name: /^yes$/i}));

        expect(onDelete).toHaveBeenCalled();
    });

    test('edit mode mobile Remove button also opens delete confirmation', () => {
        const onDelete = vi.fn();
        renderDialog({venue: editVenue, onDelete});

        const removeButton = Array.from(document.querySelectorAll('button')).find(
            (button) => button.textContent?.trim() === 'Remove'
        );

        expect(removeButton).toBeDefined();

        fireEvent.click(removeButton as HTMLButtonElement);
        fireEvent.click(screen.getByRole('button', {name: /^yes$/i}));

        expect(onDelete).toHaveBeenCalled();
    });

    test('delete confirmation closes on Escape without calling onDelete', async () => {
        const onDelete = vi.fn();
        renderDialog({venue: editVenue, onDelete});

        fireEvent.click(screen.getByRole('button', {name: /^delete venue$/i}));
        fireEvent.keyDown(document.activeElement as HTMLElement, {key: 'Escape'});

        await waitFor(() => {
            expect(screen.queryByRole('button', {name: /^yes$/i})).not.toBeInTheDocument();
        });
        expect(onDelete).not.toHaveBeenCalled();
    });

    test('delete controls are disabled and show "Deleting..." while isDeleting', () => {
        renderDialog({venue: editVenue, onDelete: vi.fn(), isDeleting: true});

        expect(screen.getByRole('button', {name: /^deleting\.\.\.$/i})).toBeDisabled();
    });

    test('edit mode Save submits updated values once form is dirty', async () => {
        const onSubmit = vi.fn();
        renderDialog({venue: editVenue, onSubmit});

        expect(screen.getByRole('button', {name: /^save$/i})).toBeDisabled();

        fireEvent.change(screen.getByRole('textbox', {name: /venue name/i}), {
            target: {value: 'Main Hall'},
        });

        fireEvent.click(screen.getByRole('button', {name: /^save$/i}));

        await waitFor(() => {
            expect(onSubmit).toHaveBeenCalledWith(
                expect.objectContaining({
                    name: 'Main Hall',
                    type: 'restaurant',
                    address: '1 St',
                })
            );
        });
    });

    test('shows submit error alert when set', () => {
        renderDialog({submitError: 'Failed to create venue'});

        expect(screen.getByRole('alert')).toHaveTextContent('Failed to create venue');
    });

    test('cancel calls onClose', () => {
        const onClose = vi.fn();
        renderDialog({onClose});

        fireEvent.click(screen.getByText('Cancel'));
        expect(onClose).toHaveBeenCalled();
    });

    test('submit button disabled while isSubmitting', () => {
        renderDialog({isSubmitting: true});

        expect(screen.getByText('Saving...')).toBeDisabled();
    });

    test('submit button shows "Saving..." when submitting', () => {
        renderDialog({isSubmitting: true});

        expect(screen.getByText('Saving...')).toBeInTheDocument();
    });

    test('cancel button disabled while isSubmitting', () => {
        renderDialog({isSubmitting: true});

        const cancelButton = screen.getByText('Cancel');
        expect(cancelButton).toBeDisabled();
    });

    test('does not render when closed', () => {
        renderDialog({open: false});

        expect(screen.queryByText('New Venue')).not.toBeInTheDocument();
    });

    test('resets form fields when dialog reopens', () => {
        const {rerender} = render(
            <ThemeProvider>
                <CreateVenueDialog
                    open={true}
                    onClose={vi.fn()}
                    onSubmit={vi.fn()}
                    isSubmitting={false}
                    submitError={null}
                />
            </ThemeProvider>
        );

        // Fill in some values
        const nameInput = screen.getByRole('textbox', {name: /venue name/i});
        fireEvent.change(nameInput, {target: {value: 'Custom Venue'}});

        expect(nameInput).toHaveValue('Custom Venue');

        // Close and reopen
        rerender(
            <ThemeProvider>
                <CreateVenueDialog
                    open={false}
                    onClose={vi.fn()}
                    onSubmit={vi.fn()}
                    isSubmitting={false}
                    submitError={null}
                />
            </ThemeProvider>
        );

        rerender(
            <ThemeProvider>
                <CreateVenueDialog
                    open={true}
                    onClose={vi.fn()}
                    onSubmit={vi.fn()}
                    isSubmitting={false}
                    submitError={null}
                />
            </ThemeProvider>
        );

        // Should have defaults
        expect(screen.getByRole('textbox', {name: /venue name/i})).toHaveValue('');
        expect(screen.getByRole('textbox', {name: /address/i})).toHaveValue('');
    });

    test('shows "Save" button in edit mode', () => {
        renderDialog({
            venue: {
                id: 'v1',
                organizationId: 'org-1',
                name: 'Main',
                type: 'restaurant',
                address: '1 St',
                ownerId: 'owner-1',
                active: true,
                createdAt: '2026-01-01T00:00:00Z',
                updatedAt: '2026-01-01T00:00:00Z',
            },
        });

        expect(screen.getByText('Edit Venue')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /^save$/i})).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /^create$/i})).not.toBeInTheDocument();
    });

    test('shows "Create" button in create mode', () => {
        renderDialog();

        expect(screen.getByRole('button', {name: /^create$/i})).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /^save$/i})).not.toBeInTheDocument();
    });
});
