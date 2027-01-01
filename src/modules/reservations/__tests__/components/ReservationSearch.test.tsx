import {beforeEach, describe, expect, test, vi} from 'vitest';
import {act, fireEvent, render, screen, within} from '@testing-library/react';

import {ThemeProvider, theme as appTheme} from '@utils/mui';
import ReservationSearch from '@modules/reservations/components/ReservationSearch';
import type {ReservationSearchProps} from '@modules/reservations/types';
import {settled} from '@/testing/settled';

const defaultProps: ReservationSearchProps = {
    value: '',
    onChange: vi.fn(),
};

function renderSearch(overrides: Partial<ReservationSearchProps> = {}): ReturnType<typeof render> & {
    props: ReservationSearchProps;
} {
    const props = {...defaultProps, ...overrides};
    const view = render(
        <ThemeProvider>
            <ReservationSearch {...props} />
        </ThemeProvider>,
    );

    return {props, ...view};
}

function activateNativeButton(button: HTMLElement, key: 'Enter' | ' '): void {
    expect(button.tagName).toBe('BUTTON');
    act(() => button.focus());
    fireEvent.keyDown(button, {key});
    // happy-dom does not perform the browser's native <button> keyboard click.
    // MUI IconButton is a native <button>, so no custom key handler is added.
    fireEvent.click(button);
    fireEvent.keyUp(button, {key});
}

describe('ReservationSearch — legacy fields', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('given the default mode, when rendered, then both legacy fields stay mounted with their test ids', () => {
        renderSearch();

        expect(screen.getByTestId('search-mobile')).toBeInTheDocument();
        expect(screen.getByTestId('search-desktop')).toBeInTheDocument();
        expect(screen.getAllByPlaceholderText('Search reservations...')).toHaveLength(2);
        expect(screen.queryByTestId('reservations-sheet-search')).not.toBeInTheDocument();
    });

    test('given the default mode, when rendered, then both responsive fields keep their legacy test ids', () => {
        renderSearch();

        expect(screen.getByTestId('search-mobile')).toHaveClass('MuiTextField-root');
        expect(screen.getByTestId('search-desktop')).toHaveClass('MuiTextField-root');
    });

    test('given either legacy field, when the operator types, then the shared onChange receives the value', () => {
        const onChange = vi.fn();
        renderSearch({onChange, value: 'Maria'});

        const mobileInput = within(screen.getByTestId('search-mobile')).getByPlaceholderText('Search reservations...');
        const desktopInput = within(screen.getByTestId('search-desktop')).getByPlaceholderText('Search reservations...');

        expect(mobileInput).toHaveValue('Maria');
        expect(desktopInput).toHaveValue('Maria');

        fireEvent.change(mobileInput, {target: {value: 'Maria S'}});
        fireEvent.change(desktopInput, {target: {value: 'John'}});

        expect(onChange).toHaveBeenNthCalledWith(1, 'Maria S');
        expect(onChange).toHaveBeenNthCalledWith(2, 'John');
    });

    test('given a non-empty value, when rendered, then exactly one clear button appears in the desktop field', () => {
        renderSearch({value: 'Maria'});

        const clearButton = within(screen.getByTestId('search-desktop')).getByRole('button', {name: 'Clear search', hidden: true});

        expect(clearButton).toBeInTheDocument();
        expect(clearButton).not.toHaveStyle({minWidth: '44px'});
        expect(clearButton).not.toHaveStyle({minHeight: '44px'});
        expect(within(screen.getByTestId('search-desktop')).getAllByRole('button', {name: 'Clear search'})).toHaveLength(1);
    });

    test('given a non-empty value, when rendered, then the mobile field has a clear button', () => {
        renderSearch({value: 'Maria'});

        const clearButton = within(screen.getByTestId('search-mobile')).getByRole('button', {name: 'Clear search', hidden: true});
        expect(clearButton).toBeInTheDocument();
        expect(clearButton).toHaveStyle({minWidth: '44px', minHeight: '44px'});
    });

    test('given a non-empty value, when the operator clicks the desktop clear button, then onChange receives an empty string once', () => {
        const onChange = vi.fn();
        renderSearch({onChange, value: 'Maria'});

        fireEvent.click(within(screen.getByTestId('search-desktop')).getByRole('button', {name: 'Clear search', hidden: true}));

        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith('');
    });

    test('given a non-empty value, when the operator clicks the mobile clear button, then onChange receives an empty string once', () => {
        const onChange = vi.fn();
        renderSearch({onChange, value: 'Maria'});

        fireEvent.click(within(screen.getByTestId('search-mobile')).getByRole('button', {name: 'Clear search', hidden: true}));

        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith('');
    });

    test('given an empty value, when rendered, then no clear button exists in either legacy field or the document', () => {
        renderSearch({value: ''});

        expect(within(screen.getByTestId('search-desktop')).queryByRole('button', {name: 'Clear search'})).toBeNull();
        expect(within(screen.getByTestId('search-mobile')).queryByRole('button', {name: 'Clear search'})).toBeNull();
        expect(screen.queryByRole('button', {name: 'Clear search'})).toBeNull();
    });

    test('given a whitespace-only value, when rendered, then both legacy fields keep their clear buttons', () => {
        renderSearch({value: '   '});

        expect(within(screen.getByTestId('search-desktop')).getByRole('button', {name: 'Clear search', hidden: true})).toBeInTheDocument();
        expect(within(screen.getByTestId('search-mobile')).getByRole('button', {name: 'Clear search', hidden: true})).toBeInTheDocument();
    });

    test('given a whitespace-only value, when the operator clicks a legacy clear button, then onChange receives an empty string for that click', () => {
        const onChange = vi.fn();
        renderSearch({onChange, value: '   '});

        fireEvent.click(within(screen.getByTestId('search-desktop')).getByRole('button', {name: 'Clear search', hidden: true}));
        fireEvent.click(within(screen.getByTestId('search-mobile')).getByRole('button', {name: 'Clear search', hidden: true}));

        expect(onChange).toHaveBeenCalledTimes(2);
        expect(onChange).toHaveBeenNthCalledWith(1, '');
        expect(onChange).toHaveBeenNthCalledWith(2, '');
    });

    test('given a non-empty value, when the operator activates the desktop clear button with Enter and Space, then onChange receives an empty string once per activation', async () => {
        const onChange = vi.fn();
        renderSearch({onChange, value: 'Maria'});

        const clearButton = within(screen.getByTestId('search-desktop')).getByRole('button', {name: 'Clear search', hidden: true});
        activateNativeButton(clearButton, 'Enter');
        activateNativeButton(clearButton, ' ');

        expect(onChange).toHaveBeenCalledTimes(2);
        expect(onChange).toHaveBeenNthCalledWith(1, '');
        expect(onChange).toHaveBeenNthCalledWith(2, '');
        await settled();
    });

    test('given a non-empty value, when the operator activates the mobile clear button with Enter and Space, then onChange receives an empty string once per activation', async () => {
        const onChange = vi.fn();
        renderSearch({onChange, value: 'Maria'});

        const clearButton = within(screen.getByTestId('search-mobile')).getByRole('button', {name: 'Clear search', hidden: true});
        activateNativeButton(clearButton, 'Enter');
        activateNativeButton(clearButton, ' ');

        expect(onChange).toHaveBeenCalledTimes(2);
        expect(onChange).toHaveBeenNthCalledWith(1, '');
        expect(onChange).toHaveBeenNthCalledWith(2, '');
        await settled();
    });

    test('given a non-empty value, when the operator clears it and the controlled value becomes empty, then both legacy clear buttons disappear', () => {
        const onChange = vi.fn();
        const {props, rerender} = renderSearch({onChange, value: 'Maria'});

        expect(within(screen.getByTestId('search-desktop')).getByRole('button', {name: 'Clear search', hidden: true})).toBeInTheDocument();
        expect(within(screen.getByTestId('search-mobile')).getByRole('button', {name: 'Clear search', hidden: true})).toBeInTheDocument();

        fireEvent.click(within(screen.getByTestId('search-desktop')).getByRole('button', {name: 'Clear search', hidden: true}));
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith('');

        rerender(
            <ThemeProvider>
                <ReservationSearch {...props} value='' />
            </ThemeProvider>,
        );

        expect(screen.queryByRole('button', {name: 'Clear search'})).toBeNull();
    });
});

describe('ReservationSearch — sheet mode', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('given sheetMode, when rendered, then exactly one full-width sheet field replaces the legacy pair', () => {
        const onChange = vi.fn();
        renderSearch({sheetMode: true, onChange, value: 'Maria'});

        const sheetField = screen.getByTestId('reservations-sheet-search');
        const input = within(sheetField).getByRole('textbox');

        expect(screen.queryByTestId('search-mobile')).not.toBeInTheDocument();
        expect(screen.queryByTestId('search-desktop')).not.toBeInTheDocument();
        expect(screen.getAllByPlaceholderText('Search reservations...')).toHaveLength(1);
        expect(input).toHaveValue('Maria');
        expect(sheetField).toHaveStyle({width: '100%'});

        fireEvent.change(input, {target: {value: 'Maria Schmidt'}});
        expect(onChange).toHaveBeenCalledWith('Maria Schmidt');
    });

    test('given sheetMode, when rendered, then the field keeps the compact tokenized surface without a popup', () => {
        renderSearch({sheetMode: true});
        const sheetField = screen.getByTestId('reservations-sheet-search');
        const inputRoot = sheetField.querySelector('.MuiOutlinedInput-root') as HTMLElement;
        const outline = inputRoot.querySelector('.MuiOutlinedInput-notchedOutline') as HTMLElement;
        const input = within(sheetField).getByRole('textbox');

        expect(inputRoot).toHaveStyle({
            height: '44px',
            borderRadius: '14px',
            backgroundColor: appTheme.palette.backgroundInput,
        });
        expect(outline).toHaveStyle({borderColor: appTheme.palette.borderPrimary});
        expect(input).toHaveStyle({color: appTheme.palette.text.primary, fontSize: '14px'});
        expect(sheetField.querySelector('.MuiInputAdornment-root svg')).not.toBeNull();
        expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
        expect(document.querySelector('.MuiPopover-root, .MuiMenu-root')).toBeNull();
    });

    test('given sheetMode and a page-level width sx, when rendered, then that width is not forwarded into the sheet field', () => {
        renderSearch({sheetMode: true, sx: {width: 321}});

        expect(screen.getByTestId('reservations-sheet-search')).not.toHaveStyle({width: '321px'});
    });

    test('given sheetMode and a non-empty value, when rendered, then the sheet field has a clear button', () => {
        renderSearch({sheetMode: true, value: 'Maria'});

        const clearButton = within(screen.getByTestId('reservations-sheet-search')).getByRole('button', {name: 'Clear search', hidden: true});
        expect(clearButton).toBeInTheDocument();
        expect(clearButton).toHaveStyle({minWidth: '44px', minHeight: '44px'});
    });

    test('given sheetMode and a non-empty value, when the operator clicks the sheet clear button, then onChange receives an empty string once', () => {
        const onChange = vi.fn();
        renderSearch({sheetMode: true, onChange, value: 'Maria'});

        fireEvent.click(within(screen.getByTestId('reservations-sheet-search')).getByRole('button', {name: 'Clear search', hidden: true}));

        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith('');
    });

    test('given sheetMode and an empty value, when rendered, then no clear button exists in the sheet or document', () => {
        renderSearch({sheetMode: true, value: ''});

        expect(within(screen.getByTestId('reservations-sheet-search')).queryByRole('button', {name: 'Clear search'})).toBeNull();
        expect(screen.queryByRole('button', {name: 'Clear search'})).toBeNull();
    });

    test('given sheetMode and a whitespace-only value, when rendered, then the sheet clear button is present and clears the value', () => {
        const onChange = vi.fn();
        renderSearch({sheetMode: true, onChange, value: '   '});

        const clearButton = within(screen.getByTestId('reservations-sheet-search')).getByRole('button', {name: 'Clear search', hidden: true});
        expect(clearButton).toBeInTheDocument();

        fireEvent.click(clearButton);

        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith('');
    });

    test('given sheetMode and a non-empty value, when the operator activates the sheet clear button with Enter and Space, then onChange receives an empty string once per activation', async () => {
        const onChange = vi.fn();
        renderSearch({sheetMode: true, onChange, value: 'Maria'});

        const clearButton = within(screen.getByTestId('reservations-sheet-search')).getByRole('button', {name: 'Clear search', hidden: true});
        activateNativeButton(clearButton, 'Enter');
        activateNativeButton(clearButton, ' ');

        expect(onChange).toHaveBeenCalledTimes(2);
        expect(onChange).toHaveBeenNthCalledWith(1, '');
        expect(onChange).toHaveBeenNthCalledWith(2, '');
        await settled();
    });

    test('given sheetMode, when the controlled value becomes empty after a clear, then the sheet clear button disappears', () => {
        const onChange = vi.fn();
        const {props, rerender} = renderSearch({sheetMode: true, onChange, value: 'Maria'});

        const clearButton = within(screen.getByTestId('reservations-sheet-search')).getByRole('button', {name: 'Clear search', hidden: true});
        expect(clearButton).toBeInTheDocument();

        fireEvent.click(clearButton);
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith('');

        rerender(
            <ThemeProvider>
                <ReservationSearch {...props} value='' />
            </ThemeProvider>,
        );

        expect(within(screen.getByTestId('reservations-sheet-search')).queryByRole('button', {name: 'Clear search'})).toBeNull();
        expect(screen.queryByRole('button', {name: 'Clear search'})).toBeNull();
    });
});
