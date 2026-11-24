import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {fireEvent, render, screen, within} from '@testing-library/react';

import {ThemeProvider, theme as appTheme} from '@utils/mui';
import StaffFilters from '@modules/staff/components/StaffFilters';
import type {StaffFiltersProps} from '@modules/staff/types';

const venues = [
    {id: 'venue-1', name: 'Luminus Vienna'},
    {id: 'venue-2', name: 'Luminus Downtown'},
];

const defaultProps: StaffFiltersProps = {
    searchValue: '',
    onSearchChange: vi.fn(),
    roleFilter: '',
    onRoleFilterChange: vi.fn(),
    venueFilter: '',
    onVenueFilterChange: vi.fn(),
    venues,
    onAddUser: vi.fn(),
    onSearchApply: vi.fn(),
};

function renderFilters(overrides: Partial<StaffFiltersProps> = {}): StaffFiltersProps {
    const props = {...defaultProps, ...overrides};

    render(
        <ThemeProvider>
            <StaffFilters {...props} />
        </ThemeProvider>
    );

    return props;
}

function openRoleMenu(): HTMLElement {
    const comboboxes = screen.getAllByRole('combobox');
    const roleCombobox = comboboxes[comboboxes.length - 1];
    fireEvent.mouseDown(roleCombobox);

    return screen.getByRole('listbox');
}

describe('StaffFilters', () => {
    test('given an Add User handler, when the bar renders, then both Add User actions are available', () => {
        // GIVEN a caller that can create staff
        const onAddUser = vi.fn();

        // WHEN the bar renders
        renderFilters({onAddUser});

        // THEN the mobile and desktop actions are both present and wired
        const addButtons = screen.getAllByText('Add User');
        expect(addButtons).toHaveLength(2);
        fireEvent.click(addButtons[0]);
        expect(onAddUser).toHaveBeenCalledTimes(1);
    });

    test('given showAddUser=false, when the bar renders, then no Add User action is mounted', () => {
        // GIVEN a sheet instance that supplies a handler but opts out of the action
        const onAddUser = vi.fn();

        // WHEN the bar renders in sheet mode
        renderFilters({showAddUser: false, onAddUser});

        // THEN neither Add User button exists and the filter controls remain
        expect(screen.queryByRole('button', {name: /add user/i, hidden: true})).not.toBeInTheDocument();
        expect(screen.getByTestId('search-input')).toBeInTheDocument();
        expect(screen.getAllByRole('combobox')).toHaveLength(2);
    });

    test('given no Add User handler, when the bar renders, then no Add User action is mounted', () => {
        // GIVEN a read-only viewer
        renderFilters({onAddUser: undefined});

        // WHEN the bar renders
        // THEN no unreachable action is offered
        expect(screen.queryByRole('button', {name: /add user/i, hidden: true})).not.toBeInTheDocument();
    });

    test('given a typed search, when Enter is pressed, then onSearchApply is called', () => {
        // GIVEN a search field with unapplied text
        const onSearchApply = vi.fn();
        renderFilters({onSearchApply});

        // WHEN the user presses Enter in the field
        const search = screen.getByPlaceholderText('Search users...');
        fireEvent.change(search, {target: {value: 'Maria'}});
        fireEvent.keyDown(search, {key: 'Enter'});

        // THEN the page applies the typed value
        expect(onSearchApply).toHaveBeenCalledTimes(1);
    });

    test('given a non-Enter key in the search field, when pressed, then onSearchApply is not called', () => {
        // GIVEN a search field with unapplied text
        const onSearchApply = vi.fn();
        renderFilters({onSearchApply});

        // WHEN the user presses a key other than Enter
        fireEvent.keyDown(screen.getByPlaceholderText('Search users...'), {key: 'a'});

        // THEN search stays unapplied
        expect(onSearchApply).not.toHaveBeenCalled();
    });

    test('given a selected venue id missing from the venue list, when the bar renders, then the raw id is shown', () => {
        // MUI warns about out-of-range Select values; a stale filter id is
        // deliberate here, so keep the expected warning out of test output.
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

        try {
            // GIVEN a filter value whose venue is no longer in Firestore
            renderFilters({venueFilter: 'venue-missing'});

            // WHEN the bar renders
            // THEN the select degrades to the raw id instead of a blank label
            expect(screen.getByText('venue-missing')).toBeInTheDocument();
        } finally {
            errorSpy.mockRestore();
            warnSpy.mockRestore();
        }
    });

    test('given one venue, when the bar renders, then the venue filter is hidden', () => {
        // GIVEN a single-venue organization
        renderFilters({venues: [venues[0]]});

        // WHEN the bar renders
        // THEN only the role filter is offered
        expect(screen.getAllByRole('combobox')).toHaveLength(1);
        expect(screen.queryByText('All Venues')).not.toBeInTheDocument();
    });

    test('given multiple venues, when the venue menu opens, then All Venues and every venue are options', () => {
        // GIVEN a multi-venue organization
        renderFilters();

        // WHEN the venue menu opens
        fireEvent.mouseDown(screen.getAllByRole('combobox')[0]);
        const menu = screen.getByRole('listbox');

        // THEN the reset sentinel and each venue are selectable
        expect(within(menu).getByText('All Venues')).toBeInTheDocument();
        expect(within(menu).getByText('Luminus Vienna')).toBeInTheDocument();
        expect(within(menu).getByText('Luminus Downtown')).toBeInTheDocument();
    });

    test('given the staff roles, when the role menu opens, then venue_owner is not an option', () => {
        // GIVEN the role filter in its default state
        renderFilters();

        // WHEN the role menu opens
        const menu = openRoleMenu();

        // THEN only assignable staff roles are listed
        expect(within(menu).getByText('All Roles')).toBeInTheDocument();
        expect(within(menu).getByText('Manager')).toBeInTheDocument();
        expect(within(menu).getByText('Hostess')).toBeInTheDocument();
        expect(within(menu).getByText('Staff')).toBeInTheDocument();
        expect(within(menu).queryByText('Venue Owner')).not.toBeInTheDocument();
    });

    test('given sheetMode, when the bar renders, then Venue and Role sit inline in one row apart from Search', () => {
        // GIVEN the mobile sheet instance of the shared filter bar
        renderFilters({sheetMode: true, showAddUser: false});

        // WHEN the sheet controls render
        const row = screen.getByTestId('staff-filter-row');
        const search = screen.getByTestId('search-input');
        const selects = within(row).getAllByRole('combobox');

        // THEN both selects share one horizontal row, with no extra section or heading
        expect(selects).toHaveLength(2);
        expect(row).toHaveStyle({display: 'flex', flexDirection: 'row'});
        expect(selects[0].closest('.MuiFormControl-root')?.parentElement).toBe(row);
        expect(selects[1].closest('.MuiFormControl-root')?.parentElement).toBe(row);
        expect(screen.queryByText('Refine by')).not.toBeInTheDocument();
        expect(row.contains(search)).toBe(false);
    });

    test('given the default bar, when the bar renders, then the sheet-only inline row is absent', () => {
        // GIVEN the desktop/tablet filter bar
        renderFilters();

        // WHEN it renders
        // THEN its layout is unchanged
        expect(screen.queryByTestId('staff-filter-row')).not.toBeInTheDocument();
    });

    test('given sheetMode, when the selects render, then their own roots use the backgroundInput surface token', () => {
        // GIVEN the mobile sheet instance
        renderFilters({sheetMode: true, showAddUser: false});

        // WHEN the selects render
        const roots = screen.getAllByRole('combobox').map((combobox) => combobox.parentElement as HTMLElement);

        // THEN the input surface (not the outer app background) paints the fields
        expect(roots).toHaveLength(2);
        roots.forEach((root) => expect(root).toHaveStyle({backgroundColor: appTheme.palette.backgroundInput}));
    });

    test('given sheetMode, when a dropdown opens, then the field and popup use the glass tokens', () => {
        // GIVEN the sheet instance with its compact field and dark glass popup tokens
        renderFilters({sheetMode: true, showAddUser: false});
        const comboboxes = screen.getAllByRole('combobox');

        // THEN the displayed value uses the compact 44px field styling
        expect(comboboxes[0].parentElement).toHaveStyle({height: '44px'});
        expect(comboboxes[0]).toHaveStyle({fontSize: '14px'});

        // WHEN a dropdown opens
        fireEvent.mouseDown(comboboxes[1]);
        const listbox = screen.getByRole('listbox');

        // THEN it actually exposes its selectable options by name
        expect(within(listbox).getByText('All Roles')).toBeInTheDocument();
        const paper = listbox.closest('.MuiPaper-root');

        // THEN the menu is a glassy, blurred surface rather than the plain default
        expect(paper).not.toBeNull();
        expect(paper).toHaveStyle({backdropFilter: 'blur(8px)', borderRadius: '16px'});
    });

    test('when the bar renders, then its root exposes the staff-filters test id', () => {
        // GIVEN any caller of the shared filter bar
        renderFilters();

        // WHEN the bar renders
        // THEN callers can scope queries to a single instance
        expect(screen.getByTestId('staff-filters')).toBeInTheDocument();
    });
});
