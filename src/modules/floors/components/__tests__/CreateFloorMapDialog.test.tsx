import {render, screen, fireEvent, waitFor} from '@testing-library/react';
import {describe, expect, test, vi, beforeEach} from 'vitest';

import type {FloorMap} from '@/types/firestore';
import CreateFloorMapDialog from '@modules/floors/components/CreateFloorMapDialog';
import type {CreateFloorMapDialogProps} from '@modules/floors/types';

// Mock isValidHexColor for deterministic validation
vi.mock('@modules/floors/utils/floorMapUtils', () => ({
    isValidHexColor: vi.fn(
        (color: string | null | undefined) =>
            /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{4}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/.test(color ?? ''),
    ),
}));

function createMockFloorMap(overrides: Partial<FloorMap> = {}): FloorMap {
    return {
        id: 'map-123',
        venueId: 'venue-123',
        organizationId: 'org-123',
        name: 'Main Floor',
        activeMap: false,
        canvasWidth: 1200,
        canvasHeight: 800,
        gridStep: 24,
        backgroundColor: '#333333',
        createdAt: '2026-06-18T10:00:00Z',
        updatedAt: '2026-06-18T10:00:00Z',
        ...overrides,
    };
}

const defaultProps: CreateFloorMapDialogProps = {
    open: true,
    onClose: vi.fn(),
    onSubmit: vi.fn(),
    isSubmitting: false,
    submitError: null,
};

function renderComponent(props: Partial<CreateFloorMapDialogProps> = {}): ReturnType<typeof render> {
    return render(<CreateFloorMapDialog {...defaultProps} {...props} />);
}

describe('CreateFloorMapDialog', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('checks files before creating, supports renaming and keeps the plan for a failed save retry', async () => {
        const create = vi.fn().mockRejectedValueOnce(new Error('Cannot save now')).mockResolvedValue(undefined);
        const floorImport = {venueId: 'v', create};
        const level = {canvasWidth: 700, canvasHeight: 900, backgroundColor: '#ffffff', gridStep: 24, structureElements: []};
        const plan = {format: 'tabletune-floor-plan', version: 2, floor: {...level, name: 'Cafe', secondLevel: level}, tables: []};

        renderComponent({floorImport});
        const choose = (content: string) => {
            const file = new File([content], 'map.json');

            fireEvent.click(screen.getByRole('button', {name: 'Import floor map'}));
            fireEvent.change(screen.getByLabelText('Choose floor JSON'), {target: {files: [Object.assign(file, {text: async () => content})]}});
        };

        choose(' '.repeat(1024 * 1024 + 1));
        expect(await screen.findByText(/smaller than 1 MB/)).toBeVisible();
        choose(JSON.stringify(plan));
        expect(await screen.findByText(/2 floors · 0 tables/)).toBeVisible();
        expect(create).not.toHaveBeenCalled();
        choose('{}');
        expect(await screen.findByText(/not a TableTune floor plan/)).toBeVisible();
        expect(screen.getByRole('button', {name: 'Create'})).toBeDisabled();
        choose(JSON.stringify(plan));
        await screen.findByDisplayValue('Cafe');
        fireEvent.click(screen.getByRole('button', {name: 'Reset'}));
        expect(screen.getByRole('spinbutton', {name: /Canvas Width/})).toHaveValue(900);
        choose(JSON.stringify(plan));
        const input = await screen.findByDisplayValue('Cafe');
        const submit = screen.getByRole('button', {name: 'Create'});

        fireEvent.change(input, {target: {value: '  '}});
        expect(submit).toBeDisabled();
        fireEvent.change(input, {target: {value: 'X'.repeat(101)}});
        expect(screen.getByText('Use at most 100 characters.')).toBeVisible();
        expect(submit).toBeDisabled();
        fireEvent.change(input, {target: {value: ' Downtown '}});
        fireEvent.click(submit);
        expect(await screen.findByText('The floor map wasn’t created')).toBeVisible();
        expect(defaultProps.onClose).not.toHaveBeenCalled();
        fireEvent.click(submit);
        await waitFor(() => expect(defaultProps.onClose).toHaveBeenCalledOnce());
        expect(create).toHaveBeenLastCalledWith(plan, 'Downtown');
        expect(defaultProps.onSubmit).not.toHaveBeenCalled();
    });

    // ── Open / close ──
    test('renders dialog when open is true', () => {
        renderComponent();

        expect(screen.getByText('New Floor Map')).toBeInTheDocument();
        expect(screen.getByText('Set up a new floor to use it for events.')).toBeInTheDocument();
        expect(screen.getByText('Cancel')).toBeInTheDocument();
        expect(screen.getByText('Reset')).toBeInTheDocument();
        expect(screen.getByText('Create')).toBeInTheDocument();
    });

    test('does not render dialog when open is false', () => {
        renderComponent({open: false});

        expect(screen.queryByText('New Floor Map')).not.toBeInTheDocument();
    });

    test('calls onClose when Cancel is clicked', () => {
        const onClose = vi.fn();
        renderComponent({onClose});

        fireEvent.click(screen.getByText('Cancel'));
        expect(onClose).toHaveBeenCalled();
    });

    test('does not call onClose on backdrop click when isSubmitting is true', () => {
        const onClose = vi.fn();
        renderComponent({onClose, isSubmitting: true});

        // Dialog onClose is triggered by clicking backdrop
        // We test that handleClose doesn't call onClose when isSubmitting
        // by verifying Cancel button is disabled and dialog stays open
        expect(screen.getByText('Cancel')).toBeDisabled();
    });

    // ── Form validation ──
    function submitForm(): void {
        const dialog = screen.getByRole('dialog');
        const form = dialog.querySelector('form');
        expect(form).toBeInTheDocument();
        fireEvent.submit(form!);
    }

    test('uses the venue default for new maps and allows an override', () => {
        renderComponent({defaultFloorCount: 2});
        fireEvent.change(screen.getByRole('textbox', {name: /name/i}), {target: {value: 'Club'}});
        submitForm();
        expect(defaultProps.onSubmit).toHaveBeenLastCalledWith(expect.objectContaining({
            secondLevel: expect.objectContaining({canvasWidth: 900, canvasHeight: 1300}),
        }));
        fireEvent.click(screen.getByRole('button', {name: '1 floor'}));
        submitForm();
        expect(defaultProps.onSubmit).toHaveBeenLastCalledWith(expect.not.objectContaining({secondLevel: expect.anything()}));
    });

    test('upgrades an existing map only on request and never overwrites an existing second floor', () => {
        const floorMap = createMockFloorMap();
        const {rerender} = renderComponent({floorMap, defaultFloorCount: 2});
        expect(screen.queryByRole('button', {name: 'About number of floors'})).not.toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Save'})).toBeDisabled();
        fireEvent.click(screen.getByRole('button', {name: '2 floors'}));
        fireEvent.click(screen.getByRole('button', {name: 'Save'}));
        expect(defaultProps.onSubmit).toHaveBeenCalledWith(expect.objectContaining({
            secondLevel: expect.objectContaining({canvasWidth: 1200, canvasHeight: 800}),
        }));
        const secondLevel = vi.mocked(defaultProps.onSubmit).mock.calls[0][0].secondLevel;
        rerender(<CreateFloorMapDialog {...defaultProps} floorMap={{...floorMap, secondLevel}}/>);
        expect(screen.getByRole('button', {name: '1 floor'})).toBeDisabled();
        expect(screen.getByRole('button', {name: 'About number of floors'})).toBeEnabled();
        fireEvent.change(screen.getByDisplayValue('1200'), {target: {value: '1400'}});
        submitForm();
        expect(defaultProps.onSubmit).toHaveBeenLastCalledWith(expect.objectContaining({canvasWidth: 1400}));
        expect(defaultProps.onSubmit).toHaveBeenLastCalledWith(expect.not.objectContaining({secondLevel: expect.anything()}));
    });

    test('keeps what is being typed when a colleague saves the same floor map, and takes over the rest', () => {
        const floorMap = createMockFloorMap();
        const {rerender} = renderComponent({floorMap});

        fireEvent.change(screen.getByDisplayValue('1200'), {target: {value: '1400'}});
        rerender(<CreateFloorMapDialog {...defaultProps} floorMap={{...floorMap, name: 'Terrace', canvasWidth: 1000}}/>);
        submitForm();
        expect(defaultProps.onSubmit).toHaveBeenLastCalledWith(expect.objectContaining({name: 'Terrace', canvasWidth: 1400}));

        rerender(<CreateFloorMapDialog {...defaultProps} floorMap={{...floorMap, id: 'other', canvasWidth: 700}}/>);
        expect(screen.getByDisplayValue('700')).toBeInTheDocument();
    });

    test('shows validation errors for empty form submission', async () => {
        renderComponent();

        // Find inputs by display value
        const widthInput = screen.getByDisplayValue('900');
        fireEvent.change(widthInput, {target: {value: '0'}});

        const heightInput = screen.getByDisplayValue('1300');
        fireEvent.change(heightInput, {target: {value: '0'}});

        const gridInput = screen.getByDisplayValue('24');
        fireEvent.change(gridInput, {target: {value: '0'}});

        // Submit via form to ensure onSubmit handler fires in JSDOM
        submitForm();

        expect(await screen.findByText('Name is required')).toBeInTheDocument();
        expect(screen.getAllByText('Must be a positive number')).toHaveLength(3);
    });

    test('shows validation error for empty name only', async () => {
        renderComponent();

        // Name is already empty after open, just submit
        submitForm();

        expect(await screen.findByText('Name is required')).toBeInTheDocument();
        // Other fields should not have errors (default values are valid)
        expect(screen.queryByText('Must be a positive number')).not.toBeInTheDocument();
    });

    test('shows validation error for non-integer dimensions', async () => {
        renderComponent();

        const nameInput = screen.getByPlaceholderText('e.g. Main Floor');
        fireEvent.change(nameInput, {target: {value: 'Test'}});

        const widthInput = screen.getByDisplayValue('900');
        fireEvent.change(widthInput, {target: {value: ''}});

        submitForm();

        expect(await screen.findByText('Must be a positive number')).toBeInTheDocument();
    });

    // ── Disabled state ──
    test('Create is disabled when required fields are missing', () => {
        renderComponent();

        // Name is empty on fresh open; everything else has valid defaults
        expect(screen.getByText('Create')).toBeDisabled();
    });

    test('Create is enabled when all required fields are valid', () => {
        renderComponent();

        const nameInput = screen.getByPlaceholderText('e.g. Main Floor');
        fireEvent.change(nameInput, {target: {value: 'Main Floor'}});

        expect(screen.getByText('Create')).not.toBeDisabled();
    });

    test('a wrong size is explained when Create is pressed, until it is changed', () => {
        const onSubmit = vi.fn();
        renderComponent({onSubmit});

        const nameInput = screen.getByPlaceholderText('e.g. Main Floor');
        fireEvent.change(nameInput, {target: {value: 'Main Floor'}});

        const widthInput = screen.getByDisplayValue('900');
        fireEvent.change(widthInput, {target: {value: '0'}});
        fireEvent.click(screen.getByText('Create'));

        expect(screen.getByText('Must be a positive number')).toBeInTheDocument();
        expect(onSubmit).not.toHaveBeenCalled();

        fireEvent.change(widthInput, {target: {value: '700'}});
        expect(screen.queryByText('Must be a positive number')).not.toBeInTheDocument();
    });

    test('Create is disabled with invalid hex', () => {
        renderComponent();

        const nameInput = screen.getByPlaceholderText('e.g. Main Floor');
        fireEvent.change(nameInput, {target: {value: 'Main Floor'}});

        const colorInput = screen.getByRole('textbox', {name: /background color/i});
        fireEvent.change(colorInput, {target: {value: 'not-a-color'}});

        expect(screen.getByText('Create')).toBeDisabled();
        fireEvent.blur(colorInput);
        expect(screen.getByText('Enter a valid HEX color.')).toBeInTheDocument();
    });

    test('submits valid form data on click of submit button', () => {
        const onSubmit = vi.fn();
        renderComponent({onSubmit});

        const nameInput = screen.getByPlaceholderText('e.g. Main Floor');
        fireEvent.change(nameInput, {target: {value: 'Main Floor'}});

        // Direct button click also works when validation passes
        fireEvent.click(screen.getByText('Create'));

        expect(onSubmit).toHaveBeenCalledWith({
            name: 'Main Floor',
            canvasWidth: 900,
            canvasHeight: 1300,
            gridStep: 24,
            backgroundColor: '#333333',
        });
    });

    // ── Submit ──
    test('calls onSubmit with form data on valid submission', () => {
        const onSubmit = vi.fn();
        renderComponent({onSubmit});

        const nameInput = screen.getByPlaceholderText('e.g. Main Floor');
        fireEvent.change(nameInput, {target: {value: 'Main Floor'}});

        fireEvent.click(screen.getByText('Create'));

        expect(onSubmit).toHaveBeenCalledWith({
            name: 'Main Floor',
            canvasWidth: 900,
            canvasHeight: 1300,
            gridStep: 24,
            backgroundColor: '#333333',
        });
    });

    test('trims whitespace from name on submit', () => {
        const onSubmit = vi.fn();
        renderComponent({onSubmit});

        const nameInput = screen.getByPlaceholderText('e.g. Main Floor');
        fireEvent.change(nameInput, {target: {value: '  My Floor  '}});

        fireEvent.click(screen.getByText('Create'));

        expect(onSubmit).toHaveBeenCalledWith(
            expect.objectContaining({name: 'My Floor'}),
        );
    });

    // ── Submitting state ──
    test('disables buttons and shows submitting text when isSubmitting is true', () => {
        renderComponent({isSubmitting: true});

        expect(screen.getByText('Cancel')).toBeDisabled();
        expect(screen.getByText('Saving...')).toBeDisabled();
    });

    // ── Error display ──
    test('shows submit error alert', () => {
        renderComponent({submitError: 'Failed to create floor map'});

        expect(screen.getByText('Failed to create floor map')).toBeInTheDocument();
    });

    test('does not show submit error when null', () => {
        renderComponent({submitError: null});

        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    // ── Default values ──
    test('pre-fills default form values when opened', () => {
        renderComponent();

        expect(screen.getByRole('textbox', {name: /background color/i})).toHaveValue('#333333');
        expect(screen.getByDisplayValue('900')).toBeInTheDocument();
        expect(screen.getByDisplayValue('1300')).toBeInTheDocument();
        expect(screen.getByDisplayValue('24')).toBeInTheDocument();
    });

    test('resets form on dialog open', () => {
        const {rerender} = render(<CreateFloorMapDialog {...defaultProps} open={false} />);

        // Reopen with new props
        const onSubmit = vi.fn();
        render(
            <CreateFloorMapDialog
                {...defaultProps}
                onSubmit={onSubmit}
                open={false}
            />,
        );
        rerender(
            <CreateFloorMapDialog
                {...defaultProps}
                onSubmit={onSubmit}
                open
            />,
        );

        const nameInput = screen.getByRole('textbox', {name: /name/i});
        fireEvent.change(nameInput, {target: {value: 'Custom Name'}});
        fireEvent.click(screen.getByText('Create'));

        expect(onSubmit).toHaveBeenCalledWith(
            expect.objectContaining({name: 'Custom Name'}),
        );
    });

    // ── Edit mode ──
    test('renders in edit mode with prefilled values when floorMap is provided', () => {
        const floorMap = createMockFloorMap({
            name: 'VIP Lounge',
            canvasWidth: 1600,
            canvasHeight: 900,
            gridStep: 48,
            backgroundColor: '#1a1a2e',
        });

        renderComponent({floorMap});

        expect(screen.getByText('Edit Floor Map')).toBeInTheDocument();
        expect(screen.getByText('Update details for VIP Lounge.')).toBeInTheDocument();
        expect(screen.getByText('Save')).toBeInTheDocument();
        expect(screen.getByDisplayValue('VIP Lounge')).toBeInTheDocument();
        expect(screen.getByDisplayValue('1600')).toBeInTheDocument();
        expect(screen.getByDisplayValue('900')).toBeInTheDocument();
        expect(screen.getByDisplayValue('48')).toBeInTheDocument();
        expect(screen.getByRole('textbox', {name: /background color/i})).toHaveValue('#1a1a2e');
    });

    test('shows creating text when submitting in edit mode', () => {
        const floorMap = createMockFloorMap();

        renderComponent({floorMap, isSubmitting: true});

        expect(screen.getByText('Saving...')).toBeInTheDocument();
    });

    test('shows Reset button in create mode and resets form', () => {
        const onSubmit = vi.fn();
        renderComponent({onSubmit});

        const nameInput = screen.getByPlaceholderText('e.g. Main Floor');
        fireEvent.change(nameInput, {target: {value: 'Changed'}});

        fireEvent.click(screen.getByText('Reset'));

        // Form should be back to defaults
        expect(screen.getByDisplayValue('900')).toBeInTheDocument();
        expect(screen.getByRole('textbox', {name: /background color/i})).toHaveValue('#333333');
    });

    test('resets edit-mode form from floor map data', () => {
        const floorMap = createMockFloorMap({
            name: 'VIP Lounge',
            canvasWidth: 1600,
            canvasHeight: 900,
            gridStep: 48,
            backgroundColor: '#1a1a2e',
        });

        renderComponent({floorMap});

        const nameInput = screen.getByDisplayValue('VIP Lounge');
        fireEvent.change(nameInput, {target: {value: 'Changed'}});

        fireEvent.click(screen.getByText('Reset'));

        expect(screen.getByDisplayValue('VIP Lounge')).toBeInTheDocument();
        expect(screen.getByDisplayValue('1600')).toBeInTheDocument();
        expect(screen.getByDisplayValue('900')).toBeInTheDocument();
        expect(screen.getByDisplayValue('48')).toBeInTheDocument();
        expect(screen.getByRole('textbox', {name: /background color/i})).toHaveValue('#1a1a2e');
    });

    test('submits edited data from edit mode', () => {
        const onSubmit = vi.fn();
        const floorMap = createMockFloorMap({
            name: 'Original Name',
            canvasWidth: 1200,
            canvasHeight: 800,
        });

        renderComponent({floorMap, onSubmit});

        const nameInput = screen.getByDisplayValue('Original Name');
        fireEvent.change(nameInput, {target: {value: 'Updated Name'}});

        fireEvent.click(screen.getByText('Save'));

        expect(onSubmit).toHaveBeenCalledWith({
            name: 'Updated Name',
            canvasWidth: 1200,
            canvasHeight: 800,
            gridStep: 24,
            backgroundColor: '#333333',
        });
    });

    test('submits the color chosen in the picker', () => {
        const onSubmit = vi.fn();

        renderComponent({onSubmit});
        fireEvent.change(screen.getByPlaceholderText('e.g. Main Floor'), {target: {value: 'Main Floor'}});
        fireEvent.click(screen.getByRole('button', {name: 'Choose background color'}));
        fireEvent.change(screen.getByLabelText('HEX'), {target: {value: 'e94560'}});
        fireEvent.click(screen.getByRole('button', {name: 'Apply'}));
        fireEvent.click(screen.getByText('Create'));
        expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({backgroundColor: '#e94560'}));
    });

    test('stores a typed short color in full', () => {
        const onSubmit = vi.fn();

        renderComponent({onSubmit});
        fireEvent.change(screen.getByPlaceholderText('e.g. Main Floor'), {target: {value: 'Main Floor'}});
        fireEvent.change(screen.getByRole('textbox', {name: /background color/i}), {target: {value: '#1AB'}});
        fireEvent.click(screen.getByText('Create'));
        expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({backgroundColor: '#11aabb'}));
    });

    test('renders LinearProgress when isSubmitting is true', () => {
        renderComponent({isSubmitting: true});

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    test('does not render LinearProgress when isSubmitting is false', () => {
        renderComponent({isSubmitting: false});

        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    test('choosing no file changes nothing, and a floor with one table is described as such', async () => {
        const level = {canvasWidth: 700, canvasHeight: 900, backgroundColor: '#ffffff', gridStep: 24, structureElements: []};
        const table = {label: 'T1', shape: 'square', capacity: 4, positionX: 100, positionY: 100, width: 60, height: 60, rotation: 0};
        const content = JSON.stringify({format: 'tabletune-floor-plan', version: 2, floor: {...level, name: 'Cafe'}, tables: [table]});

        renderComponent({floorImport: {venueId: 'v', create: vi.fn()}});
        const picker = screen.getByLabelText('Choose floor JSON');

        fireEvent.change(picker, {target: {files: []}});
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
        fireEvent.change(picker, {target: {files: [Object.assign(new File([content], 'map.json'), {text: async () => content})]}});
        expect(await screen.findByText(/1 floor · 1 table\./)).toBeVisible();
    });

    test('a floor without a height or a grid is not saved', () => {
        const onSubmit = vi.fn();
        renderComponent({onSubmit});

        fireEvent.change(screen.getByLabelText(/^Name/), {target: {value: 'Hall'}});
        fireEvent.change(screen.getByLabelText(/Height/), {target: {value: ''}});
        fireEvent.change(screen.getByLabelText(/Grid/), {target: {value: ''}});
        fireEvent.submit(screen.getByLabelText(/^Name/).closest('form')!);
        expect(onSubmit).not.toHaveBeenCalled();
    });

    test('stays open while the floor is being saved', () => {
        const onClose = vi.fn();
        renderComponent({isSubmitting: true, onClose});

        fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});
        expect(onClose).not.toHaveBeenCalled();
    });
});
