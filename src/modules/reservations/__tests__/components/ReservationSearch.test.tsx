import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, render, screen, within} from '@testing-library/react';

import {ThemeProvider, theme as appTheme} from '@utils/mui';
import ReservationSearch from '@modules/reservations/components/ReservationSearch';
import type {ReservationSearchProps} from '@modules/reservations/types';

const defaultProps: ReservationSearchProps = {
    value: '',
    onChange: vi.fn(),
};

function renderSearch(overrides: Partial<ReservationSearchProps> = {}): ReservationSearchProps {
    const props = {...defaultProps, ...overrides};

    render(
        <ThemeProvider>
            <ReservationSearch {...props} />
        </ThemeProvider>,
    );

    return props;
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
});
