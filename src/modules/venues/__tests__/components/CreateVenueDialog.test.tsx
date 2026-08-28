import React from 'react';
import {describe, expect, test, vi, afterEach} from 'vitest';
import {render, screen, fireEvent, waitFor} from '@testing-library/react';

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

        // Submit with empty name — Zod validation should block submission
        fireEvent.click(screen.getByRole('button', {name: /^create$/i}));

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
