import {describe, expect, test, vi, afterEach} from 'vitest';
import {render, screen, fireEvent, waitFor, within} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui/ThemeProvider';
import CreateVenueDialog from '@modules/venues/components/CreateVenueDialog';
import type {CreateVenueDialogProps} from '@modules/venues/components/CreateVenueDialog';
import type {Venue} from '@/types/firestore';
import {defaultServiceHours} from '@/utils/venue-time';

vi.mock('@modules/app/components/FormTimePicker', () => ({
    default: ({label, value, onChange, options}: {
        label: string; value: string; onChange: (_value: string) => void; options: {disabled: boolean};
    }) => (
        <label>{label}<input type='time' value={value} disabled={options.disabled}
            onChange={(event) => onChange(event.target.value)} /></label>
    ),
}));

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

function renderDialog(props: Partial<CreateVenueDialogProps> = {}) {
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

        expect(screen.getByText('Create New Venue')).toBeInTheDocument();
        expect(screen.getByRole('textbox', {name: /venue name/i})).toBeInTheDocument();
        expect(screen.getByRole('textbox', {name: /address/i})).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /^create$/i})).toBeInTheDocument();
        expect(screen.getByText('Cancel')).toBeInTheDocument();
    });

    test('renders create mode subtitle', () => {
        renderDialog();

        expect(screen.getByText('Set up a new venue with all the details.')).toBeInTheDocument();
    });

    test('renders edit mode subtitle with venue name', () => {
        renderDialog({venue: editVenue});

        expect(screen.getByText('Update details for Main.')).toBeInTheDocument();
        const fields = screen.getByRole('region', {name: 'Edit Venue fields'});
        expect(fields).toHaveAttribute('tabindex', '0');
        expect(fields).toContainElement(screen.getByRole('textbox', {name: /address/i}));
    });

    test('defaults day to day business off for legacy venues and saves the switch', async () => {
        const onSubmit = vi.fn();
        renderDialog({venue: {...editVenue, timeZone: 'Europe/Belgrade', serviceHours: defaultServiceHours()}, onSubmit});
        const active = screen.getByRole('switch', {name: 'Venue active'});
        const business = screen.getByRole('switch', {name: 'Day to day operations'});
        expect(business).not.toBeChecked();
        expect(screen.queryByText('Configure working hours')).not.toBeInTheDocument();
        fireEvent.click(business);
        expect(active.compareDocumentPosition(business) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(business.compareDocumentPosition(screen.getByText('Configure working hours')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: /^save$/i}));
        await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({dayToDayBusiness: true})));
    });

    test('allows changing the default for new maps without changing existing maps', async () => {
        const onSubmit = vi.fn();
        renderDialog({venue: {...editVenue, defaultFloorCount: 2}, onSubmit});
        expect(screen.getByRole('button', {name: '2 floors'})).toHaveAttribute('aria-pressed', 'true');
        fireEvent.click(screen.getByRole('button', {name: '1 floor'}));
        fireEvent.click(screen.getByRole('button', {name: /^save$/i}));
        await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({defaultFloorCount: 1})));
    });

    test('preselects the saved day to day business setting', () => {
        renderDialog({venue: {...editVenue, dayToDayBusiness: true}});
        expect(screen.getByRole('switch', {name: 'Day to day operations'})).toBeChecked();
    });

    test('preserves an existing timezone alias and saves a searched IANA zone', async () => {
        const onSubmit = vi.fn();
        renderDialog({venue: {...editVenue, timeZone: 'US/Eastern', serviceHours: defaultServiceHours()}, onSubmit});

        const timezone = screen.getByRole('combobox', {name: 'Venue timezone'});
        expect(timezone).toHaveValue('US/Eastern');
        fireEvent.focus(timezone);
        fireEvent.change(timezone, {target: {value: 'Serbia'}});
        fireEvent.click(await screen.findByRole('option', {name: 'Europe/Belgrade'}));
        expect(timezone).toHaveValue('Europe/Belgrade');
        fireEvent.click(screen.getByRole('button', {name: /^save$/i}));
        await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({timeZone: 'Europe/Belgrade'})));
    });

    test('preserves an excluded saved timezone when editing unrelated fields', async () => {
        const onSubmit = vi.fn();
        renderDialog({venue: {...editVenue, timeZone: 'Asia/Tokyo', serviceHours: defaultServiceHours()}, onSubmit});

        const timezone = screen.getByRole('combobox', {name: 'Venue timezone'});
        expect(timezone).toHaveValue('Asia/Tokyo');
        expect(screen.getByText('Timezone for working days')).toBeInTheDocument();
        fireEvent.focus(timezone);
        fireEvent.change(timezone, {target: {value: 'Tokyo'}});
        expect(screen.queryByRole('option', {name: 'Asia/Tokyo'})).not.toBeInTheDocument();
        fireEvent.blur(timezone);
        fireEvent.change(screen.getByRole('textbox', {name: /venue name/i}), {target: {value: 'Main Hall'}});
        fireEvent.click(screen.getByRole('button', {name: /^save$/i}));
        await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({timeZone: 'Asia/Tokyo'})));
    });

    test('close button calls onClose', () => {
        const onClose = vi.fn();
        renderDialog({onClose});

        fireEvent.click(screen.getByRole('button', {name: 'Close dialog'}));
        expect(onClose).toHaveBeenCalled();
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
        const onSubmit = vi.fn();
        renderDialog({onSubmit});

        const nameInput = screen.getByRole('textbox', {name: /venue name/i});
        fireEvent.change(nameInput, {target: {value: "Dave's Place"}});
        fireEvent.blur(nameInput);

        // Blur should NOT trigger validation errors (mode: onSubmit default)
        expect(screen.queryByText('Only letters, numbers, and spaces allowed')).not.toBeInTheDocument();
        fireEvent.change(screen.getByRole('textbox', {name: /address/i}), {target: {value: '123 Main Street'}});

        fireEvent.click(screen.getByRole('button', {name: /^create$/i}));

        expect(await screen.findByText('Only letters, numbers, and spaces allowed')).toBeInTheDocument();
        expect(onSubmit).not.toHaveBeenCalled();
    });

    test('active switch toggles its value', () => {
        renderDialog();

        const activeSwitch = screen.getByRole('switch', {name: 'Venue active'});
        expect(activeSwitch).toBeChecked();

        fireEvent.click(activeSwitch);

        expect(activeSwitch).not.toBeChecked();
    });

    test('type select allows changing the venue type', () => {
        renderDialog();

        fireEvent.mouseDown(screen.getByRole('combobox', {name: /venue type/i}));
        expect(screen.queryByRole('option', {name: 'Other'})).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('option', {name: 'Restaurant'}));

        expect(screen.getByRole('combobox', {name: /venue type/i})).toHaveTextContent('Restaurant');
    });

    test('preserves a saved Other type without offering it as a choice', async () => {
        const onSubmit = vi.fn();
        renderDialog({venue: {...editVenue, type: 'other'}, onSubmit});

        const type = screen.getByRole('combobox', {name: /venue type/i});
        expect(type).toHaveTextContent('Other');
        fireEvent.mouseDown(type);
        expect(screen.queryByRole('option', {name: 'Other'})).not.toBeInTheDocument();
        fireEvent.keyDown(screen.getByRole('listbox'), {key: 'Escape'});
        await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
        fireEvent.change(screen.getByRole('textbox', {name: /venue name/i}), {target: {value: 'Updated'}});
        fireEvent.submit(type.closest('form')!);

        await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({name: 'Updated', type: 'other'})));
    });

    test('edit mode delete flow requires confirmation before calling onDelete', () => {
        const onDelete = vi.fn();
        renderDialog({venue: editVenue, onDelete});

        fireEvent.click(screen.getByRole('button', {name: /^delete$/i}));
        const confirmDialog = screen.getByRole('dialog', {name: 'Delete Venue?'});
        fireEvent.click(within(confirmDialog).getByRole('button', {name: /^cancel$/i}));

        expect(onDelete).not.toHaveBeenCalled();
    });

    test('edit mode delete flow calls onDelete after confirming', () => {
        const onDelete = vi.fn();
        renderDialog({venue: editVenue, onDelete});

        fireEvent.click(screen.getByRole('button', {name: /^delete$/i}));
        const confirmDialog = screen.getByRole('dialog', {name: 'Delete Venue?'});
        fireEvent.click(within(confirmDialog).getByRole('button', {name: /^delete$/i}));

        expect(onDelete).toHaveBeenCalled();
    });

    test('delete confirmation closes on Escape without calling onDelete', async () => {
        const onDelete = vi.fn();
        renderDialog({venue: editVenue, onDelete});

        fireEvent.click(screen.getByRole('button', {name: /^delete$/i}));
        fireEvent.keyDown(document.activeElement as HTMLElement, {key: 'Escape'});

        await waitFor(() => {
            expect(screen.queryByRole('dialog', {name: 'Delete Venue?'})).not.toBeInTheDocument();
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

        expect(screen.getByRole('button', {name: /^save$/i})).toBeEnabled();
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

    test('expands working hours without modifying the venue and retains edits when collapsed', async () => {
        const onSubmit = vi.fn();
        const venue = {...editVenue, dayToDayBusiness: true, timeZone: 'Europe/Berlin', serviceHours: {
            ...defaultServiceHours(), sunday: [], closed: false, dateOverrides: {'2026-12-24': []},
        }};
        renderDialog({venue, onSubmit});

        const configure = screen.getByRole('button', {name: /configure working hours/i});
        const save = screen.getByRole('button', {name: /^save$/i});
        expect(configure).toHaveAttribute('aria-expanded', 'false');
        expect(save).toBeDisabled();
        fireEvent.click(configure);
        expect(configure).toHaveAttribute('aria-expanded', 'true');
        expect(save).toBeDisabled();
        expect(screen.getByRole('switch', {name: 'Sunday open'})).not.toBeChecked();
        const monday = within(screen.getByRole('group', {name: 'Monday period 1'}));
        expect(monday.getByLabelText('Opens')).toHaveValue('08:00');
        fireEvent.change(monday.getByLabelText('Closes'), {target: {value: '22:00'}});
        fireEvent.click(screen.getByRole('button', {name: 'Add Monday period'}));
        expect(screen.getByRole('group', {name: 'Monday period 2'})).toBeInTheDocument();
        expect(screen.getByRole('alert')).toHaveTextContent('Enter valid opening and closing times.');
        expect(save).toBeDisabled();
        fireEvent.click(screen.getByRole('button', {name: 'Remove Monday period 2'}));
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        fireEvent.click(configure);
        fireEvent.click(configure);
        expect(within(screen.getByRole('group', {name: 'Monday period 1'})).getByLabelText('Closes')).toHaveValue('22:00');
        fireEvent.click(configure);
        fireEvent.click(screen.getByRole('switch', {name: 'Day to day operations'}));
        expect(screen.queryByText('Configure working hours')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('switch', {name: 'Day to day operations'}));
        fireEvent.click(screen.getByRole('button', {name: /configure working hours/i}));
        expect(within(screen.getByRole('group', {name: 'Monday period 1'})).getByLabelText('Closes')).toHaveValue('22:00');
        fireEvent.click(screen.getByRole('button', {name: /configure working hours/i}));
        fireEvent.click(save);
        await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
            serviceHours: expect.objectContaining({
                monday: [{opens: '08:00', closes: '22:00'}], sunday: [],
                closed: false, dateOverrides: {'2026-12-24': []},
            }),
        })));
    });

    test('opens and closes weekdays and preserves the temporary closure setting', async () => {
        const onSubmit = vi.fn();
        const venue = {...editVenue, dayToDayBusiness: true, timeZone: 'Europe/Berlin', serviceHours: {...defaultServiceHours(), sunday: []}};
        renderDialog({venue, onSubmit});
        fireEvent.click(screen.getByRole('button', {name: /configure working hours/i}));
        fireEvent.click(screen.getByRole('switch', {name: 'Sunday open'}));
        expect(screen.getByRole('group', {name: 'Sunday period 1'})).toBeInTheDocument();
        fireEvent.click(screen.getByRole('switch', {name: 'Monday open'}));
        expect(screen.queryByRole('group', {name: 'Monday period 1'})).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('switch', {name: 'Venue temporarily closed'}));
        fireEvent.click(screen.getByRole('button', {name: /^save$/i}));
        await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
            serviceHours: expect.objectContaining({monday: [], sunday: [{opens: '08:00', closes: '23:00'}], closed: true}),
        })));
    });

    test('shows submit error text when set', () => {
        renderDialog({submitError: 'Failed to create venue'});

        expect(screen.getByText('Failed to create venue')).toBeInTheDocument();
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

        expect(screen.queryByText('Create New Venue')).not.toBeInTheDocument();
    });

    test('resets form fields when dialog reopens', () => {
        const {rerender} = render(
            <ThemeProvider>
                <CreateVenueDialog
                    open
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
                    open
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

    test('Escape does not close the form while it is being saved', () => {
        const onClose = vi.fn();
        const {rerender} = renderDialog({onClose, isSubmitting: true});
        fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});
        expect(onClose).not.toHaveBeenCalled();

        rerender(<ThemeProvider><CreateVenueDialog {...defaultProps} onClose={onClose} /></ThemeProvider>);
        fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});
        expect(onClose).toHaveBeenCalledOnce();
    });
});
