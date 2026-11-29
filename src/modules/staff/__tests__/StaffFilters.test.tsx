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

function renderSheetFilters(overrides: Partial<StaffFiltersProps> = {}): StaffFiltersProps {
    return renderFilters({sheetMode: true, showAddUser: false, ...overrides});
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

    test('given a controlled search field, when text is typed, then onSearchChange receives each live value', () => {
        // GIVEN a caller that owns the single live search state
        const onSearchChange = vi.fn();
        renderFilters({onSearchChange});

        // WHEN the operator types without pressing Enter
        const search = screen.getByPlaceholderText('Search users...');
        fireEvent.change(search, {target: {value: 'M'}});
        fireEvent.change(search, {target: {value: 'Maria'}});

        // THEN every change reaches the caller immediately
        expect(onSearchChange).toHaveBeenCalledTimes(2);
        expect(onSearchChange).toHaveBeenNthCalledWith(1, 'M');
        expect(onSearchChange).toHaveBeenNthCalledWith(2, 'Maria');
    });

    test('given typed search text, when the field is cleared, then onSearchChange receives an empty value', () => {
        // GIVEN a search field with text to clear
        const onSearchChange = vi.fn();
        renderFilters({searchValue: 'Maria', onSearchChange});

        // WHEN the operator clears it without an Apply step
        fireEvent.change(screen.getByPlaceholderText('Search users...'), {target: {value: ''}});

        // THEN the caller receives the empty search immediately
        expect(onSearchChange).toHaveBeenCalledWith('');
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

        // THEN both native selects share one horizontal row, with no extra section or heading
        expect(selects).toHaveLength(2);
        expect(selects.every((select) => select.tagName === 'SELECT')).toBe(true);
        expect(row).toHaveStyle({display: 'flex', flexDirection: 'row', width: '100%', minWidth: 0});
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

    describe('sheetMode native pickers', () => {
        test('given sheetMode, when the bar renders, then Venue is a labelled native select with a unique id', () => {
            // GIVEN the mobile sheet instance of the shared filter bar
            renderSheetFilters();

            // WHEN the sheet controls render
            const venueSelect = screen.getByTestId('staff-venue-filter');

            // THEN the OS/touch picker is a real select, labelled by its visible field label
            expect(venueSelect.tagName).toBe('SELECT');
            expect(venueSelect).toHaveAttribute('id', 'staff-venue-filter');
            expect(screen.getByRole('combobox', {name: 'Venue'})).toBe(venueSelect);
            expect(screen.getByLabelText('Venue')).toBe(venueSelect);
            expect(screen.getByTestId('staff-role-filter')).not.toBe(venueSelect);
        });

        test('given sheetMode, when the bar renders, then Role is a labelled native select with a unique id', () => {
            // GIVEN the mobile sheet instance of the shared filter bar
            renderSheetFilters();

            // WHEN the sheet controls render
            const roleSelect = screen.getByTestId('staff-role-filter');

            // THEN the OS/touch picker is a real select, labelled by its visible field label
            expect(roleSelect.tagName).toBe('SELECT');
            expect(roleSelect).toHaveAttribute('id', 'staff-role-filter');
            expect(screen.getByRole('combobox', {name: 'Role'})).toBe(roleSelect);
            expect(screen.getByLabelText('Role')).toBe(roleSelect);
        });

        test('given multiple venues, when the sheet renders, then All Venues and every venue are real options', () => {
            // GIVEN a multi-venue organization in the mobile sheet
            renderSheetFilters();

            // WHEN the native Venue picker renders
            const options = within(screen.getByTestId('staff-venue-filter')).getAllByRole('option');

            // THEN the empty sentinel comes first, followed by the venue list
            expect(options.map((option) => option.textContent)).toEqual([
                'All Venues',
                'Luminus Vienna',
                'Luminus Downtown',
            ]);
            expect(options.map((option) => option.getAttribute('value'))).toEqual(['', 'venue-1', 'venue-2']);
        });

        test('given the staff roles, when the sheet renders, then only assignable roles are real options', () => {
            // GIVEN the role filter in its default state in the mobile sheet
            renderSheetFilters();

            // WHEN the native Role picker renders
            const options = within(screen.getByTestId('staff-role-filter')).getAllByRole('option');

            // THEN only the assignable staff roles are offered
            expect(options.map((option) => option.textContent)).toEqual([
                'All Roles',
                'Manager',
                'Hostess',
                'Staff',
            ]);
            expect(options.map((option) => option.getAttribute('value'))).toEqual(['', 'manager', 'hostess', 'staff']);
        });

        test('given native pickers, when a venue option changes, then only the venue handler receives the id', () => {
            // GIVEN independent filter callbacks
            const onVenueFilterChange = vi.fn();
            const onRoleFilterChange = vi.fn();
            renderSheetFilters({onVenueFilterChange, onRoleFilterChange});

            // WHEN the operator picks another venue on the OS picker
            fireEvent.change(screen.getByTestId('staff-venue-filter'), {target: {value: 'venue-2'}});

            // THEN the venue filter changes immediately and the role filter stays put
            expect(onVenueFilterChange).toHaveBeenCalledWith('venue-2');
            expect(onRoleFilterChange).not.toHaveBeenCalled();
        });

        test('given native pickers, when a role option changes, then only the role handler receives the role', () => {
            // GIVEN independent filter callbacks
            const onVenueFilterChange = vi.fn();
            const onRoleFilterChange = vi.fn();
            renderSheetFilters({onVenueFilterChange, onRoleFilterChange});

            // WHEN the operator picks a role on the OS picker
            fireEvent.change(screen.getByTestId('staff-role-filter'), {target: {value: 'manager'}});

            // THEN the role filter changes immediately and the venue filter stays put
            expect(onRoleFilterChange).toHaveBeenCalledWith('manager');
            expect(onVenueFilterChange).not.toHaveBeenCalled();
        });

        test('given an applied role, when the empty sentinel is picked, then the filter is cleared', () => {
            // GIVEN an applied role filter in the sheet
            const onRoleFilterChange = vi.fn();
            renderSheetFilters({roleFilter: 'manager', onRoleFilterChange});

            // WHEN the operator picks "All Roles"
            fireEvent.change(screen.getByTestId('staff-role-filter'), {target: {value: ''}});

            // THEN the page receives the empty sentinel
            expect(onRoleFilterChange).toHaveBeenCalledWith('');
        });

        test('given sheetMode, when the pickers render, then no MUI menu, portal or arrow surface is mounted', () => {
            // GIVEN the mobile sheet instance
            renderSheetFilters();

            // WHEN the native pickers render
            // THEN option lists stay OS-rendered: no MUI listbox, paper, popup or arrow icon
            expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
            expect(document.querySelector('.MuiMenu-root, .MuiPopover-root, .MuiPaper-root')).toBeNull();
            expect(document.querySelector('.MuiSelect-icon')).toBeNull();
            expect(document.querySelector('[style*="backdrop-filter"], [style*="backdropFilter"]')).toBeNull();
        });

        test('given sheetMode, when the pickers render, then compact theme tokens and equal-width fields are used', () => {
            // GIVEN the mobile sheet instance
            renderSheetFilters();

            // WHEN the native pickers render
            const row = screen.getByTestId('staff-filter-row');
            const fields = [
                screen.getByTestId('staff-venue-filter'),
                screen.getByTestId('staff-role-filter'),
            ];

            // THEN both fields share the row equally with no fixed minimum width
            fields.forEach((select) => {
                const field = select.closest('.MuiFormControl-root') as HTMLElement;

                expect(field).toHaveStyle({flex: '1 1 0', minWidth: 0});
            });

            // THEN their input surfaces use the 44px touch target and tokenized colors
            fields.forEach((select) => {
                const inputRoot = select.closest('.MuiOutlinedInput-root') as HTMLElement;
                const outline = inputRoot.querySelector('.MuiOutlinedInput-notchedOutline') as HTMLElement;

                expect(inputRoot).toHaveStyle({
                    height: '44px',
                    minHeight: '44px',
                    boxSizing: 'border-box',
                    borderRadius: '14px',
                    backgroundColor: appTheme.palette.backgroundInput,
                });
                expect(select).toHaveStyle({color: appTheme.palette.text.primary, fontSize: '14px'});
                expect(outline).toHaveStyle({borderColor: appTheme.palette.borderPrimary});
            });

            // THEN the empty sentinel never overlaps a shrunken label
            expect(document.querySelector('label[for="staff-venue-filter"]')).toHaveClass('MuiInputLabel-shrink');
            expect(document.querySelector('label[for="staff-role-filter"]')).toHaveClass('MuiInputLabel-shrink');
            expect(document.querySelector('label[for="staff-venue-filter"]')).toHaveStyle({color: appTheme.palette.textMuted});

            // THEN Search stays outside the inline row
            expect(row.contains(screen.getByTestId('search-input'))).toBe(false);
        });

        test('given one venue, when the sheet renders, then only the native Role picker is offered', () => {
            // GIVEN a single-venue organization in the sheet
            renderSheetFilters({venues: [venues[0]]});
            const row = screen.getByTestId('staff-filter-row');

            // WHEN the sheet controls render
            // THEN the Venue picker is hidden and Role owns the row
            expect(screen.queryByTestId('staff-venue-filter')).not.toBeInTheDocument();
            expect(screen.getByTestId('staff-role-filter')).toBeInTheDocument();
            expect(within(row).getAllByRole('combobox')).toHaveLength(1);
        });
    });

    test('given the default bar, when it renders, then desktop keeps MUI menus, both Add User actions and zero native selects', () => {
        // GIVEN the desktop/tablet filter bar
        renderFilters();

        // WHEN it renders
        // THEN its MUI comboboxes and both Add User actions are unchanged
        expect(screen.getAllByRole('combobox')).toHaveLength(2);
        expect(document.querySelectorAll('select')).toHaveLength(0);
        expect(screen.getAllByText('Add User')).toHaveLength(2);

        // WHEN a filter menu opens
        fireEvent.mouseDown(screen.getAllByRole('combobox')[0]);

        // THEN it still renders a MUI listbox of menu items
        const menu = screen.getByRole('listbox');
        expect(within(menu).getByText('All Venues')).toBeInTheDocument();
        expect(menu.querySelectorAll('.MuiMenuItem-root')).toHaveLength(3);
    });

    test('given the default bar and a non-empty search, when the clear button is clicked, then onSearchChange receives an empty string', () => {
        // GIVEN the desktop/tablet mount of the shared filter bar
        const onSearchChange = vi.fn();
        renderFilters({searchValue: 'Maria', onSearchChange});

        // WHEN the operator clicks the field's clear button
        const field = screen.getByTestId('staff-filters');
        const clearButton = within(field).getByRole('button', {name: 'Clear search', hidden: true});

        expect(clearButton.tagName).toBe('BUTTON');

        fireEvent.click(clearButton);

        // THEN the single live search state receives the empty value
        expect(onSearchChange).toHaveBeenCalledTimes(1);
        expect(onSearchChange).toHaveBeenCalledWith('');
        expect(screen.getByTestId('search-input')).toBeInTheDocument();
        expect(screen.getByPlaceholderText('Search users...')).toBeInTheDocument();
    });

    test('given sheet mode and a non-empty search, when the clear button is clicked, then onSearchChange receives an empty string', () => {
        // GIVEN the mobile sheet mount of the same filter field
        const onSearchChange = vi.fn();
        renderSheetFilters({searchValue: 'Maria', onSearchChange});

        // WHEN the operator clicks the sheet's clear button
        const field = screen.getByTestId('staff-filters');
        const clearButton = within(field).getByRole('button', {name: 'Clear search', hidden: true});

        expect(within(field).getAllByRole('button', {name: 'Clear search', hidden: true})).toHaveLength(1);

        fireEvent.click(clearButton);

        // THEN the caller receives the empty value exactly once
        expect(onSearchChange).toHaveBeenCalledTimes(1);
        expect(onSearchChange).toHaveBeenCalledWith('');
        expect(within(screen.getByTestId('staff-filter-row')).queryByRole('button', {name: 'Clear search'})).toBeNull();
    });

    test('given empty and whitespace-only search values, then the button follows the strict value predicate in both modes', () => {
        // GIVEN an empty controlled value in the default bar
        const onSearchChange = vi.fn();
        const {rerender} = render(
            <ThemeProvider>
                <StaffFilters {...defaultProps} searchValue='' onSearchChange={onSearchChange} />
            </ThemeProvider>,
        );

        // THEN no clear button is mounted
        expect(within(screen.getByTestId('staff-filters')).queryByRole('button', {name: 'Clear search'})).toBeNull();

        // WHEN the value becomes whitespace-only in the same mount
        rerender(
            <ThemeProvider>
                <StaffFilters {...defaultProps} searchValue='   ' onSearchChange={onSearchChange} />
            </ThemeProvider>,
        );

        // THEN the button is present and clears to an empty string
        fireEvent.click(within(screen.getByTestId('staff-filters')).getByRole('button', {name: 'Clear search', hidden: true}));
        expect(onSearchChange).toHaveBeenCalledTimes(1);
        expect(onSearchChange).toHaveBeenCalledWith('');

        // WHEN the sheet mount receives an empty value
        renderSheetFilters({searchValue: ''});

        // THEN its field has no clear button either
        expect(within(screen.getAllByTestId('staff-filters')[1]).queryByRole('button', {name: 'Clear search'})).toBeNull();
    });

    test('given the desktop MUI selects, when options are chosen, then the matching callbacks receive their values', () => {
        // GIVEN the permanent bar with both role-aware dropdowns
        const onVenueFilterChange = vi.fn();
        const onRoleFilterChange = vi.fn();
        renderFilters({onVenueFilterChange, onRoleFilterChange});

        // WHEN the operator picks a venue and then a role from the MUI menus
        fireEvent.mouseDown(screen.getAllByRole('combobox')[0]);
        fireEvent.click(screen.getByRole('option', {name: 'Luminus Downtown'}));

        const roleMenu = openRoleMenu();
        fireEvent.click(within(roleMenu).getByText('Manager'));

        // THEN each controlled filter receives exactly its selected value
        expect(onVenueFilterChange).toHaveBeenCalledWith('venue-2');
        expect(onRoleFilterChange).toHaveBeenCalledWith('manager');
    });

    test('given a selected desktop role, when the bar renders, then its human label replaces the placeholder', () => {
        // GIVEN a caller-controlled non-empty role filter
        renderFilters({roleFilter: 'manager'});

        // THEN the renderValue branch shows the label instead of the muted sentinel
        expect(screen.getByText('Manager')).toBeInTheDocument();
        expect(screen.queryByText('Role')).not.toBeInTheDocument();
    });

    test('when the bar renders, then its root exposes the staff-filters test id', () => {
        // GIVEN any caller of the shared filter bar
        renderFilters();

        // WHEN the bar renders
        // THEN callers can scope queries to a single instance
        expect(screen.getByTestId('staff-filters')).toBeInTheDocument();
    });
});
