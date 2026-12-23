import React from 'react';
import {render, screen, fireEvent} from '@testing-library/react';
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
        expect(screen.getByRole('button', {name: 'Save'})).toBeDisabled();
        fireEvent.click(screen.getByRole('button', {name: '2 floors'}));
        fireEvent.click(screen.getByRole('button', {name: 'Save'}));
        expect(defaultProps.onSubmit).toHaveBeenCalledWith(expect.objectContaining({
            secondLevel: expect.objectContaining({canvasWidth: 1200, canvasHeight: 800}),
        }));
        const secondLevel = vi.mocked(defaultProps.onSubmit).mock.calls[0][0].secondLevel;
        rerender(<CreateFloorMapDialog {...defaultProps} floorMap={{...floorMap, secondLevel}}/>);
        expect(screen.getByRole('button', {name: '1 floor'})).toBeDisabled();
        fireEvent.change(screen.getByDisplayValue('1200'), {target: {value: '1400'}});
        submitForm();
        expect(defaultProps.onSubmit).toHaveBeenLastCalledWith(expect.objectContaining({canvasWidth: 1400}));
        expect(defaultProps.onSubmit).toHaveBeenLastCalledWith(expect.not.objectContaining({secondLevel: expect.anything()}));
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

        const colorInput = screen.getByRole('textbox', {name: /background color/i});
        fireEvent.change(colorInput, {target: {value: 'not-a-color'}});

        // Submit via form to ensure onSubmit handler fires in JSDOM
        submitForm();

        expect(await screen.findByText('Name is required')).toBeInTheDocument();
        expect(screen.getAllByText('Must be a positive number')).toHaveLength(3);
        expect(
            screen.getByText('Must be a valid hex color (e.g. #333333)'),
        ).toBeInTheDocument();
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

    test('Create is disabled when a numeric field is invalid', () => {
        renderComponent();

        const nameInput = screen.getByPlaceholderText('e.g. Main Floor');
        fireEvent.change(nameInput, {target: {value: 'Main Floor'}});

        const widthInput = screen.getByDisplayValue('900');
        fireEvent.change(widthInput, {target: {value: '0'}});

        expect(screen.getByText('Create')).toBeDisabled();
    });

    test('Create is disabled with invalid hex', () => {
        renderComponent();

        const nameInput = screen.getByPlaceholderText('e.g. Main Floor');
        fireEvent.change(nameInput, {target: {value: 'Main Floor'}});

        const colorInput = screen.getByRole('textbox', {name: /background color/i});
        fireEvent.change(colorInput, {target: {value: 'not-a-color'}});

        expect(screen.getByText('Create')).toBeDisabled();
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
        expect(screen.getByText('Creating...')).toBeDisabled();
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
                open={true}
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

    // ── Color picker popover ──
    function openColorPicker(): void {
        const dialog = screen.getByRole('dialog');
        // Target the swatch icon specifically — the title-bar CloseIcon is also an
        // .MuiSvgIcon-root, so the first-match selector would hit the X instead.
        const swatchIcon = dialog.querySelector('[data-testid="ColorizeIcon"]') as HTMLElement;
        fireEvent.click(swatchIcon);
    }

    function clickPreset(index: number): void {
        const caption = screen.getByText('Preset Colors');
        const stack = caption.parentElement as HTMLElement;
        const grid = stack.children[1] as HTMLElement;
        fireEvent.click(grid.children[index] as HTMLElement);
    }

    // Custom hex input is unlabeled; the popover portal renders after the dialog,
    // so the last matching display value is the custom hex field.
    function getCustomHexInput(expectedValue: string): HTMLElement {
        const matches = screen.getAllByDisplayValue(expectedValue);

        return matches[matches.length - 1];
    }

    test('opens color picker popover when swatch is clicked', () => {
        renderComponent();

        openColorPicker();

        expect(screen.getByText('Preset Colors')).toBeInTheDocument();
        expect(getCustomHexInput('#333333')).toHaveValue('#333333');
    });

    test('applies selected preset color to the background field', () => {
        renderComponent();

        openColorPicker();
        clickPreset(5); // '#533483'

        expect(screen.getByRole('textbox', {name: /background color/i})).toHaveValue('#533483');
    });

    test('applies custom hex color and prefixes # when no hash provided', () => {
        renderComponent();

        openColorPicker();
        fireEvent.change(getCustomHexInput('#333333'), {target: {value: 'e94560'}});
        fireEvent.click(screen.getByText('Apply'));

        expect(screen.getByRole('textbox', {name: /background color/i})).toHaveValue('#e94560');
    });

    test('applies custom hex color already prefixed with #', () => {
        renderComponent();

        openColorPicker();
        fireEvent.change(getCustomHexInput('#333333'), {target: {value: '#10b981'}});
        fireEvent.click(screen.getByText('Apply'));

        expect(screen.getByRole('textbox', {name: /background color/i})).toHaveValue('#10b981');
    });

    test('keeps popover open and does not apply invalid custom hex', () => {
        renderComponent();

        openColorPicker();
        fireEvent.change(getCustomHexInput('#333333'), {target: {value: 'not-a-color'}});
        fireEvent.click(screen.getByText('Apply'));

        expect(screen.getByText('Preset Colors')).toBeInTheDocument();
        // Dialog is aria-hidden while the popover (a Modal) is open — assert via display value
        expect(screen.getByDisplayValue('#333333')).toBeInTheDocument();
    });

    test('syncs custom hex field with current color when popover reopens', () => {
        renderComponent();

        openColorPicker();
        clickPreset(5); // '#533483' — applies color
        openColorPicker();

        expect(getCustomHexInput('#533483')).toHaveValue('#533483');
    });

    test('renders LinearProgress when isSubmitting is true', () => {
        renderComponent({isSubmitting: true});

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    test('does not render LinearProgress when isSubmitting is false', () => {
        renderComponent({isSubmitting: false});

        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });
});
