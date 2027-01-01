import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {render, screen, fireEvent, waitFor, within} from '@testing-library/react';
import {LocalizationProvider} from '@mui/x-date-pickers/LocalizationProvider';
import {AdapterDayjs} from '@mui/x-date-pickers/AdapterDayjs';
import dayjs from 'dayjs';

import {ThemeProvider} from '@utils/mui';
import {openEveryDay} from '@/testing/eventTimes';
import EventFormDialog from '@modules/events/components/EventFormDialog';

const mockUseFloorMapsByVenue = vi.fn();

vi.mock('@/hooks/floorMaps.hooks', () => ({
    useFloorMapsByVenue: (...args: unknown[]) => mockUseFloorMapsByVenue(...args),
}));

// One object for all renders, as the query cache returns it.
let mockServiceHours: ReturnType<typeof openEveryDay> | undefined;

vi.mock('@/hooks/useActiveVenue', () => ({
    useActiveVenue: () => ({id: 'venue-1', name: 'Main Hall', organizationId: 'org-1', isLoading: false,
        dayToDayBusiness: true, timeZone: 'UTC', serviceHours: mockServiceHours ??= openEveryDay('08:00', '16:00')}),
}));

const mockEvent = {
    id: 'evt-1',
    organizationId: 'org-1',
    venueId: 'venue-1',
    name: 'Test Night',
    description: 'A great event',
    startDate: '2026-06-15T20:00:00',
    endDate: '2026-06-16T02:00:00',
    floorMapSnapshotId: null,
    status: 'confirmed' as const,
    category: 'Special Event',
    visibility: 'public' as const,
    entryPrice: 12.5,
    contactEmail: '',
    contactPhone: '',
    externalUrl: '',
    tags: ['VIP'],
    coverImageUrl: '',
    createdAt: '2026-01-01T00:00:00',
    updatedAt: '2026-01-01T00:00:00',
};

function renderDialog(props: Partial<React.ComponentProps<typeof EventFormDialog>> = {}) {
    const defaultProps = {
        open: true,
        event: null,
        isSubmitting: false,
        onSubmit: vi.fn(),
        onClose: vi.fn(),
    };

    return render(
        <ThemeProvider>
            <LocalizationProvider dateAdapter={AdapterDayjs}>
                <EventFormDialog {...defaultProps} {...props} />
            </LocalizationProvider>
        </ThemeProvider>
    );
}

/**
 * MUI X v9 pickers render a sectioned field with a visually hidden `<input>`
 * that the label's `for` points at — its value holds the display-format string.
 */
function getPickerInput(label: string): HTMLInputElement {
    const labelEl = screen.getByText(label);
    const htmlFor = labelEl.getAttribute('for');
    const input = htmlFor ? document.getElementById(htmlFor) : null;

    if (!(input instanceof HTMLInputElement)) {
        throw new Error(`Picker input not found for label ${label}`);
    }

    return input;
}

describe('EventFormDialog', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockServiceHours = undefined;
        window.confirm = vi.fn().mockReturnValue(true) as (message?: string) => boolean;
        mockUseFloorMapsByVenue.mockReturnValue({data: []});
    });

    test('leaves the start to the user and suggests closing time as the end, also for another date', () => {
        const tomorrow = dayjs().add(1, 'day');
        const weekday = tomorrow.format('dddd').toLowerCase();
        mockServiceHours = {...openEveryDay('08:00', '16:00'), [weekday]: [{opens: '09:00', closes: '21:30'}]};
        renderDialog();

        expect(getPickerInput('Event Date').value).toBe(dayjs().format('DD/MMM/YYYY'));
        expect(getPickerInput('Starts').value).toBe('');
        expect(getPickerInput('Ends').value).toBe('16:00');
        expect(screen.getByText('Open from 08:00 to 16:00.')).toBeInTheDocument();

        fireEvent.change(getPickerInput('Event Date'), {target: {value: tomorrow.format('DD/MMM/YYYY')}});
        expect(getPickerInput('Starts').value).toBe('');
        expect(getPickerInput('Ends').value).toBe('21:30');

        fireEvent.change(getPickerInput('Ends'), {target: {value: '20:00'}});
        fireEvent.change(getPickerInput('Event Date'), {target: {value: dayjs().format('DD/MMM/YYYY')}});
        expect(getPickerInput('Ends').value).toBe('20:00');
    });

    test('saves an event only within the working hours', async () => {
        const onSubmit = vi.fn();
        mockUseFloorMapsByVenue.mockReturnValue({data: [{id: 'fm-1', name: 'Main Floor', activeMap: true}]});
        renderDialog({onSubmit});
        fireEvent.change(screen.getByRole('textbox', {name: /event name/i}), {target: {value: 'Matinee'}});
        fireEvent.change(getPickerInput('Starts'), {target: {value: '07:00'}});
        fireEvent.click(screen.getByText('Create'));
        expect(await screen.findByText('The venue opens at 08:00.')).toBeInTheDocument();

        fireEvent.change(getPickerInput('Starts'), {target: {value: '12:00'}});
        fireEvent.change(getPickerInput('Ends'), {target: {value: '17:00'}});
        fireEvent.click(screen.getByText('Create'));
        expect(await screen.findByText('The venue closes at 16:00.')).toBeInTheDocument();
        expect(onSubmit).not.toHaveBeenCalled();

        fireEvent.change(getPickerInput('Ends'), {target: {value: '16:00'}});
        fireEvent.click(screen.getByText('Create'));
        await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({startTime: '12:00', endTime: '16:00'})));
    });

    describe('at a venue that closes after midnight', () => {
        const night = dayjs().add(7, 'day');
        const nextDay = night.add(1, 'day');
        const day = (value: dayjs.Dayjs) => value.format('YYYY-MM-DD');
        const lateEvent = {
            ...mockEvent, floorMapSnapshotId: 'fm-1', startDate: `${day(nextDay)}T01:00:00`, endDate: `${day(nextDay)}T08:00:00`,
        };
        const rename = () => fireEvent.change(screen.getByRole('textbox', {name: /event name/i}), {target: {value: 'After Hours'}});

        beforeEach(() => {
            mockServiceHours = openEveryDay('08:00', '01:00');
            mockUseFloorMapsByVenue.mockReturnValue({data: [{id: 'fm-1', name: 'Main Floor', activeMap: true}]});
        });

        test('puts a new event after midnight on the next calendar date, and says so', async () => {
            const onSubmit = vi.fn();
            mockServiceHours = openEveryDay('08:00', '03:00');
            renderDialog({onSubmit});
            const tomorrow = dayjs().add(1, 'day');

            fireEvent.change(getPickerInput('Starts'), {target: {value: '01:00'}});
            expect(screen.getByRole('status')).toHaveTextContent(`After midnight: starts ${tomorrow.format('ddd, MMM D')} at 01:00.`);

            rename();
            fireEvent.click(screen.getByText('Create'));
            await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({startDate: day(tomorrow), startTime: '01:00'})));
        });

        test('shows a saved event on its evening and leaves its date alone when only the name changes', async () => {
            const onSubmit = vi.fn();
            renderDialog({event: lateEvent, onSubmit});

            expect(getPickerInput('Event Date').value).toBe(night.format('DD/MMM/YYYY'));

            rename();
            fireEvent.click(screen.getByText('Save'));
            await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({startDate: day(nextDay)})));
        });

        test('keeps an older event outside the working hours until its time is changed', async () => {
            const onSubmit = vi.fn();
            renderDialog({event: lateEvent, onSubmit});

            fireEvent.change(getPickerInput('Ends'), {target: {value: '07:00'}});
            fireEvent.click(screen.getByText('Save'));
            expect(await screen.findByText('The venue closes at 01:00.')).toBeInTheDocument();
            expect(onSubmit).not.toHaveBeenCalled();
        });

        test('keeps the day of an older event that was saved without a real start time', async () => {
            const onSubmit = vi.fn();
            renderDialog({event: {...lateEvent, startDate: `${day(night)}T00:00:00`, endDate: `${day(night)}T23:59:00`}, onSubmit});

            expect(getPickerInput('Event Date').value).toBe(night.format('DD/MMM/YYYY'));
            expect(screen.queryByText(/After midnight/)).not.toBeInTheDocument();

            rename();
            fireEvent.click(screen.getByText('Save'));
            await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({startDate: day(night)})));
        });
    });

    test('keeps what is being typed when a colleague changes the same event, and takes over the rest', async () => {
        const onSubmit = vi.fn();
        mockUseFloorMapsByVenue.mockReturnValue({data: [{id: 'fm-1', name: 'Main Floor', activeMap: true}]});
        const stored = {...mockEvent, floorMapSnapshotId: 'fm-1'};
        const form = (event: typeof stored) => (
            <ThemeProvider>
                <LocalizationProvider dateAdapter={AdapterDayjs}>
                    <EventFormDialog open event={event} isSubmitting={false} onSubmit={onSubmit} onClose={vi.fn()} />
                </LocalizationProvider>
            </ThemeProvider>
        );
        const {rerender} = render(form(stored));

        expect(screen.getByRole('button', {name: 'Save'})).toBeDisabled();
        fireEvent.change(screen.getByDisplayValue('Test Night'), {target: {value: 'Jazz Night'}});
        rerender(form({...stored, name: 'Rock Night', description: 'With a live band'}));
        expect(screen.getByDisplayValue('Jazz Night')).toBeInTheDocument();
        expect(screen.getByDisplayValue('With a live band')).toBeInTheDocument();
        // There is still something to save, without typing again.
        expect(screen.getByRole('button', {name: 'Save'})).toBeEnabled();
        fireEvent.click(screen.getByRole('button', {name: 'Save'}));
        await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({name: 'Jazz Night', description: 'With a live band'})));
    });

    test('uses shorter DD/MM/YY format on mobile viewports', () => {
        const originalMatchMedia = window.matchMedia;
        window.matchMedia = vi.fn().mockImplementation((query: string) => ({
            matches: query === '(max-width:599.95px)',
            media: query,
            onchange: null,
            addListener: vi.fn(),
            removeListener: vi.fn(),
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            dispatchEvent: vi.fn(),
        })) as unknown as typeof window.matchMedia;

        renderDialog();

        expect(getPickerInput('Event Date').value).toBe(dayjs().format('DD/MM/YY'));

        window.matchMedia = originalMatchMedia;
    });

    test('renders in create mode', () => {
        renderDialog();

        expect(screen.getByText('Create New Event')).toBeInTheDocument();
        expect(screen.getByText('Create')).toBeInTheDocument();
        expect(screen.queryByText('Delete Event')).not.toBeInTheDocument();
    });

    test('uses the venueId prop to load floor maps in create mode', () => {
        renderDialog({venueId: 'venue-prop-1'});

        expect(mockUseFloorMapsByVenue).toHaveBeenLastCalledWith('venue-prop-1', 'org-1');
    });

    test('falls back to active venue when no venueId prop is provided', () => {
        renderDialog();

        expect(mockUseFloorMapsByVenue).toHaveBeenLastCalledWith('venue-1', 'org-1');
    });

    test('renders in edit mode', () => {
        renderDialog({event: mockEvent});

        expect(screen.getByText('Edit Event')).toBeInTheDocument();
        expect(screen.getByText('Save')).toBeInTheDocument();
        expect(screen.queryByText('Delete Event')).not.toBeInTheDocument();
    });

    test('resets form when reset button is clicked', () => {
        renderDialog();

        expect(screen.getByText('Reset')).toBeInTheDocument();
    });

    test('renders compact layout without section headers', () => {
        renderDialog();

        // Section headers removed for compactness
        expect(screen.queryByText('General Information')).not.toBeInTheDocument();
        expect(screen.queryByText('Schedule')).not.toBeInTheDocument();
        expect(screen.queryByText('Capacity')).not.toBeInTheDocument();
        expect(screen.queryByText('Additional Settings')).not.toBeInTheDocument();
        expect(screen.queryByText('Location')).not.toBeInTheDocument();
        // Cover image upload zone should be visible with compact label
        expect(screen.getByText('Cover image')).toBeInTheDocument();
        // Floor plan select label
        expect(screen.getByLabelText('Select floor map *')).toBeInTheDocument();
    });

    test('renders event name in edit mode title', () => {
        renderDialog({event: mockEvent});
        expect(screen.getByText(/Update details for/)).toBeInTheDocument();
    });

    test('keeps edit mode UI during the close fade when the event prop flips to null', async () => {
        const onClose = vi.fn();
        const onSubmit = vi.fn();

        const Harness = () => {
            const [open, setOpen] = React.useState(true);
            const [event, setEvent] = React.useState<typeof mockEvent | null>(mockEvent);

            return (
                <ThemeProvider>
                    <LocalizationProvider dateAdapter={AdapterDayjs}>
                        <EventFormDialog
                            open={open}
                            event={event}
                            isSubmitting={false}
                            onSubmit={onSubmit}
                            onClose={() => {
                                onClose();
                                setOpen(false);
                                setEvent(null);
                            }}
                        />
                    </LocalizationProvider>
                </ThemeProvider>
            );
        };

        const {unmount} = render(<Harness />);

        expect(screen.getByText('Edit Event')).toBeInTheDocument();
        expect(screen.getByText(/Update details for Test Night\./)).toBeInTheDocument();

        // Cancel: parent sets both open->false and event->null simultaneously;
        // during MUI's ~225ms close-fade the dialog stays mounted. Title must not
        // flip to "Create New Event" (the flash bug) — the snapshot holds edit mode.
        fireEvent.click(screen.getByTestId('CloseIcon'));

        expect(screen.getByText('Edit Event')).toBeInTheDocument();
        expect(screen.getByText(/Update details for Test Night\./)).toBeInTheDocument();
        expect(screen.queryByText('Create New Event')).not.toBeInTheDocument();

        // Exit transition eventually unmounts the dialog
        await waitFor(() => {
            expect(screen.queryByText('Edit Event')).not.toBeInTheDocument();
        });
        unmount();
    });

    test('does not stay stuck in edit mode across a create-mode reopen', async () => {
        const onClose = vi.fn();
        const onSubmit = vi.fn();

        const Harness = () => {
            const [open, setOpen] = React.useState(true);
            const [event, setEvent] = React.useState<typeof mockEvent | null>(mockEvent);

            return (
                <ThemeProvider>
                    <LocalizationProvider dateAdapter={AdapterDayjs}>
                        <EventFormDialog
                            open={open}
                            event={event}
                            isSubmitting={false}
                            onSubmit={onSubmit}
                            onClose={() => {
                                onClose();
                                setOpen(false);
                                setEvent(null);
                            }}
                        />
                        <button data-testid='reopen-create' onClick={() => setOpen(true)}>
                            reopen
                        </button>
                    </LocalizationProvider>
                </ThemeProvider>
            );
        };

        const {unmount} = render(<Harness />);

        expect(screen.getByText('Edit Event')).toBeInTheDocument();

        // Close the edit dialog (event -> null, open -> false)
        fireEvent.click(screen.getByTestId('CloseIcon'));

        await waitFor(() => {
            expect(screen.queryByText('Edit Event')).not.toBeInTheDocument();
        });

        // Reopen for a new event (still event=null): snapshot must unpin -> create mode
        fireEvent.click(screen.getByTestId('reopen-create'));

        expect(screen.getByText('Create New Event')).toBeInTheDocument();
        expect(screen.queryByText('Edit Event')).not.toBeInTheDocument();
        unmount();
    });

    test('shows linear progress when submitting', () => {
        renderDialog({isSubmitting: true});

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.getByText('Saving...')).toBeInTheDocument();
    });

    test('shows close icon button', () => {
        const onClose = vi.fn();
        renderDialog({onClose});

        const closeButton = screen.getByTestId('CloseIcon');
        fireEvent.click(closeButton);

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('disables submit button when submitting', () => {
        renderDialog({isSubmitting: true});

        const submitButton = screen.getByText('Saving...').closest('button');
        expect(submitButton).toBeDisabled();
    });

    test('renders event name input', () => {
        renderDialog();

        const nameInput = screen.getByRole('textbox', {name: /event name/i});
        expect(nameInput).toBeInTheDocument();
    });

    test('calls onClose via close icon when not dirty', () => {
        const onClose = vi.fn();
        renderDialog({onClose});

        const closeButton = screen.getByTestId('CloseIcon');
        fireEvent.click(closeButton);

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('shows Cancel, Reset and Create buttons in create mode', () => {
        renderDialog();

        expect(screen.getByText('Cancel')).toBeInTheDocument();
        expect(screen.getByText('Reset')).toBeInTheDocument();
        expect(screen.getByText('Create')).toBeInTheDocument();
    });

    test('calls onClose via Cancel button', () => {
        const onClose = vi.fn();
        renderDialog({onClose});

        fireEvent.click(screen.getByText('Cancel'));

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('asks before closing a changed form and closes only after Yes', async () => {
        const onClose = vi.fn();
        renderDialog({event: mockEvent, onClose});
        fireEvent.change(screen.getByRole('textbox', {name: /event name/i}), {target: {value: 'New name'}});

        fireEvent.click(screen.getByText('Cancel'));
        expect(screen.getByText(/You have unsaved changes/)).toBeInTheDocument();
        expect(onClose).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', {name: 'Yes'}));
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('Reset brings back the saved values of an existing event', async () => {
        renderDialog({event: mockEvent});
        const nameInput = screen.getByRole('textbox', {name: /event name/i});
        fireEvent.change(nameInput, {target: {value: 'New name'}});

        fireEvent.click(screen.getByText('Reset'));

        expect(nameInput).toHaveValue('Test Night');
        await waitFor(() => expect(screen.getByRole('button', {name: 'Save'})).toBeDisabled());
    });

    test('does not show delete button in create mode', () => {
        renderDialog();

        expect(screen.queryByText('Delete Event')).not.toBeInTheDocument();
    });

    test('shows progress bar when isDeleting in edit mode', () => {
        renderDialog({event: mockEvent, isDeleting: true});

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    test('renders floor map dropdown options when floor maps exist', () => {
        mockUseFloorMapsByVenue.mockReturnValue({
            data: [{id: 'fm-1', name: 'Main Floor', activeMap: true}, {id: 'fm-2', name: 'VIP Floor', activeMap: true}],
        });

        // Use edit mode so venueId is pre-set, enabling floor map dropdown
        renderDialog({event: mockEvent});

        expect(screen.getByLabelText('Select floor map *')).toBeInTheDocument();

        // Open the dropdown to reveal menu items
        const select = screen.getByLabelText('Select floor map *');
        fireEvent.mouseDown(select);

        expect(screen.getByText('Main Floor')).toBeInTheDocument();
        expect(screen.getByText('VIP Floor')).toBeInTheDocument();
    });

    test('shows no floor maps hint when no floor maps exist', () => {
        mockUseFloorMapsByVenue.mockReturnValue({data: []});

        renderDialog();

        expect(screen.getByLabelText('Select floor map *')).toBeDisabled();
        expect(screen.getByText('Create a floor map or activate the existing one to enable this field.')).toBeInTheDocument();
    });

    test('starts the entry price at 0 for a new event and at the saved price for an existing one', () => {
        const {unmount} = renderDialog();
        expect(screen.getByRole('spinbutton', {name: /entry price/i})).toHaveValue(0);
        unmount();

        renderDialog({event: mockEvent});
        expect(screen.getByRole('spinbutton', {name: /entry price/i})).toHaveValue(12.5);
    });

    test('puts 0 back when the entry price is left empty', () => {
        renderDialog({event: mockEvent});
        const price = screen.getByRole('spinbutton', {name: /entry price/i});

        fireEvent.change(price, {target: {value: ''}});
        expect(price).toHaveValue(null);

        fireEvent.blur(price);
        expect(price).toHaveValue(0);
    });

    test('submits the category picked from the list and keeps an older typed one selectable', async () => {
        const onSubmit = vi.fn();
        renderDialog({event: {...mockEvent, category: 'club-night', floorMapSnapshotId: 'fm-1'}, onSubmit});

        const select = screen.getByRole('combobox', {name: /category/i});
        expect(select).toHaveTextContent('club-night');

        fireEvent.mouseDown(select);
        expect(screen.getByRole('option', {name: 'club-night'})).toBeInTheDocument();
        fireEvent.click(screen.getByRole('option', {name: 'Wedding'}));
        fireEvent.click(screen.getByText('Save'));

        await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({category: 'Wedding'})));
    });

    test('keeps the floor map of an existing event selected after it was deactivated', async () => {
        const onSubmit = vi.fn();
        mockUseFloorMapsByVenue.mockReturnValue({
            data: [{id: 'fm-1', name: 'Main Floor', activeMap: false}, {id: 'fm-2', name: 'Old Floor', activeMap: false}],
        });
        renderDialog({event: {...mockEvent, floorMapSnapshotId: 'fm-1'}, onSubmit});

        const select = screen.getByLabelText('Select floor map *');
        expect(select).toHaveTextContent('Main Floor (inactive)');
        expect(select).not.toHaveAttribute('aria-disabled', 'true');

        fireEvent.mouseDown(select);
        expect(screen.getAllByRole('option')).toHaveLength(1);

        fireEvent.change(screen.getByRole('textbox', {name: /event name/i, hidden: true}), {target: {value: 'New name'}});
        fireEvent.click(screen.getByText('Save'));
        await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({name: 'New name', floorMapId: 'fm-1'})));
    });

    test('shows the floor map of an event that uses its own copy', () => {
        mockUseFloorMapsByVenue.mockReturnValue({data: []});
        renderDialog({event: {...mockEvent, floorMapSnapshotId: 'copy-1', floorMapName: 'Summer Terrace'}});

        expect(screen.getByLabelText('Select floor map *')).toHaveTextContent('Summer Terrace');
    });

    test('keeps Save disabled for an existing event while a mandatory field is empty', () => {
        mockUseFloorMapsByVenue.mockReturnValue({data: []});
        renderDialog({event: mockEvent});

        fireEvent.change(screen.getByRole('textbox', {name: /event name/i}), {target: {value: 'New name'}});

        expect(screen.getByLabelText('Select floor map *')).toBeDisabled();
        expect(screen.getByText('Save').closest('button')).toBeDisabled();
    });

    test('starts a new event on the main floor of the venue without counting as a change', () => {
        mockUseFloorMapsByVenue.mockReturnValue({data: [{id: 'fm-1', name: 'Main Floor', activeMap: true}]});
        const onClose = vi.fn();
        renderDialog({onClose});

        expect(screen.getByLabelText('Select floor map *')).toHaveTextContent('Main Floor');
        fireEvent.click(screen.getByText('Cancel'));
        expect(onClose).toHaveBeenCalledOnce();
    });

    test('hides inactive floor maps from dropdown', () => {
        mockUseFloorMapsByVenue.mockReturnValue({
            data: [
                {id: 'fm-1', name: 'Main Floor', activeMap: true},
                {id: 'fm-2', name: 'Old Floor', activeMap: false},
            ],
        });

        renderDialog({event: mockEvent});

        fireEvent.mouseDown(screen.getByLabelText('Select floor map *'));

        expect(screen.getByText('Main Floor')).toBeInTheDocument();
        expect(screen.queryByText('Old Floor')).not.toBeInTheDocument();
    });

    test('shows linear progress and disables all controls while floor maps load', () => {
        mockUseFloorMapsByVenue.mockReturnValue({data: [], isLoading: true});
        renderDialog();

        // Linear progress rendered
        expect(screen.getByRole('progressbar')).toBeInTheDocument();

        // Text fields disabled
        expect(screen.getByRole('textbox', {name: /event name/i})).toBeDisabled();
        expect(screen.getByRole('combobox', {name: /category/i})).toHaveAttribute('aria-disabled', 'true');
        expect(getPickerInput('Event Date')).toBeDisabled();
        expect(getPickerInput('Starts')).toBeDisabled();

        // Picker open (calendar/clock) buttons disabled — form is fully inert
        const dateFieldRoot = getPickerInput('Event Date').closest('div[class*="PickersInput"]') as HTMLElement;
        expect(within(dateFieldRoot).getByRole('button', {name: /^choose date/i})).toBeDisabled();

        const timeFieldRoot = getPickerInput('Starts').closest('div[class*="PickersInput"]') as HTMLElement;
        expect(within(timeFieldRoot).getByRole('button', {name: /^choose time/i})).toBeDisabled();

        // Selects disabled
        expect(screen.getByRole('combobox', {name: /event status/i})).toHaveAttribute('aria-disabled', 'true');

        expect(screen.getByRole('spinbutton', {name: /entry price/i})).toBeDisabled();

        // Footer buttons disabled
        expect(screen.getByText('Cancel').closest('button')).toBeDisabled();
        expect(screen.getByText('Reset').closest('button')).toBeDisabled();
        expect(screen.getByText('Create').closest('button')).toBeDisabled();

        // Cover image dropzone has pointer-events none (blocks click + drag-drop)
        const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
        const dropzone = fileInput.closest('div') as HTMLElement;
        expect(dropzone).toHaveStyle({pointerEvents: 'none'});

        // CloseIcon remains enabled as an escape hatch
        expect(screen.getByTestId('CloseIcon').closest('button')).not.toBeDisabled();
    });

    test('shows linear progress while floor maps load in edit mode', () => {
        mockUseFloorMapsByVenue.mockReturnValue({data: [], isLoading: true});
        renderDialog({event: mockEvent});

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.getByRole('textbox', {name: /event name/i})).toBeDisabled();
        expect(screen.getByText('Save').closest('button')).toBeDisabled();
        expect(screen.getByTestId('CloseIcon').closest('button')).not.toBeDisabled();
    });

    test('an emptied price becomes free of charge again', () => {
        renderDialog();
        const price = screen.getByRole<HTMLInputElement>('spinbutton', {name: /Entry Price/});

        fireEvent.focus(price);
        fireEvent.change(price, {target: {value: ''}});
        fireEvent.blur(price);
        expect(price).toHaveValue(0);
        fireEvent.change(price, {target: {value: '15'}});
        fireEvent.blur(price);
        expect(price).toHaveValue(15);
    });

    test('closes at once while nothing was entered, and says when the floor maps cannot be read', () => {
        const onClose = vi.fn();
        mockUseFloorMapsByVenue.mockReturnValue({data: undefined, isError: true});
        renderDialog({onClose});

        expect(screen.getByText('Error loading floor maps')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));
        expect(onClose).toHaveBeenCalledOnce();
    });

    test('an old event without a date opens without one instead of failing', () => {
        renderDialog({event: {...mockEvent, startDate: ''}});

        expect(getPickerInput('Event Date').value).toBe('');
        expect(screen.getByRole('textbox', {name: /event name/i})).toHaveValue('Test Night');
    });
});
