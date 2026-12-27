import React from 'react';
import {describe, expect, test} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import {ThemeProvider} from '@utils/mui';
import CreateStaffDialog from '@modules/staff/components/CreateStaffDialog';

const defaultProps = {
    open: true,
    onClose: () => undefined,
    onSubmit: () => undefined,
    isSubmitting: false,
    venues: [{id: 'venue-1', name: 'Luminus Vienna'}],
    loginDomain: 'luminus.org',
};

describe('debug role select body', () => {
    test('inspect body around Role select', () => {
        const {container} = render(
            <ThemeProvider>
                <CreateStaffDialog {...defaultProps} />
            </ThemeProvider>
        );
        console.log('CONTAINER comboboxes:', container.querySelectorAll('[role="combobox"]').length);
        console.log('BODY comboboxes:', document.body.querySelectorAll('[role="combobox"]').length);
        console.log('BODY listbox count:', document.body.querySelectorAll('[role="listbox"]').length);
        const idx = document.body.innerHTML.indexOf('Role');
        console.log('BODY AROUND ROLE:', document.body.innerHTML.slice(idx - 300, idx + 1200).replace(/class="[^"]*"/g, ''));
        console.log('CONTAINER HTML LENGTH:', container.innerHTML.length);
        expect(true).toBe(true);
    });
});