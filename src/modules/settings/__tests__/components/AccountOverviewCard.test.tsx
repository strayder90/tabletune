import React from 'react';
import {describe, expect, test} from 'vitest';
import {render, screen} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import AccountOverviewCard from '@modules/settings/components/AccountOverviewCard';
import {USER_ROLE_LABELS} from '@modules/settings/constants/accountLabels';
import type {AppUser} from '@/types/firestore';

const baseUser: AppUser = {
    id: 'user-1',
    organizationId: 'org-1',
    firstName: 'Ada',
    lastName: 'Lovelace',
    email: 'ada@tabletune.test',
    phone: '+1 555 0100',
    role: 'manager',
    venueIds: ['venue-1'],
    isActive: true,
    createdAt: '',
    updatedAt: '',
    createdBy: null,
    updatedBy: null,
};

interface RenderOptions {
    user?: AppUser;
    organizationName?: string | null;
    venueNames?: readonly string[];
}

function renderCard(options: RenderOptions = {}): void {
    // `in` (not a destructuring default) so an explicitly-`undefined` prop is
    // honoured — the defaults only apply when the caller omits the key.
    const user = options.user ?? baseUser;
    const organizationName = 'organizationName' in options ? options.organizationName : 'Table Tune Ltd';
    const venueNames = 'venueNames' in options ? options.venueNames : ['The Ivy', 'The Oak'];

    render(
        <ThemeProvider>
            <AccountOverviewCard user={user} organizationName={organizationName} venueNames={venueNames} />
        </ThemeProvider>
    );
}

/** The value that sits beside the given label row. */
function rowValue(label: string): string {
    const labelNode = screen.getByText(label);

    return labelNode.nextElementSibling?.textContent ?? '';
}

describe('AccountOverviewCard', () => {
    test('given a fully populated profile, when rendered, then every row shows its label and value', () => {
        renderCard();

        expect(screen.getByText('Email')).toBeInTheDocument();
        expect(rowValue('Email')).toBe('ada@tabletune.test');

        expect(screen.getByText('Role')).toBeInTheDocument();
        expect(rowValue('Role')).toBe(USER_ROLE_LABELS.manager);

        expect(screen.getByText('Organization')).toBeInTheDocument();
        expect(rowValue('Organization')).toBe('Table Tune Ltd');

        expect(screen.getByText('Assigned venues')).toBeInTheDocument();
        expect(rowValue('Assigned venues')).toBe('The Ivy, The Oak');
    });

    test('given an unrecognised-but-valid role, when rendered, then the shared label map is used', () => {
        renderCard({user: {...baseUser, role: 'venue_owner'}});

        expect(rowValue('Role')).toBe('Venue Owner');
    });

    test('given an absent role on a partial profile, when rendered, then the em-dash fallback is shown', () => {
        renderCard({user: {...baseUser, role: undefined} as unknown as AppUser});

        expect(rowValue('Role')).toBe('—');
    });

    test('given a role outside the union, when rendered, then the em-dash fallback is shown instead of a blank cell', () => {
        renderCard({user: {...baseUser, role: 'unknown' as AppUser['role']}});

        expect(rowValue('Role')).toBe('—');
    });

    test('given an absent email, when rendered, then the em-dash placeholder is shown', () => {
        renderCard({user: {...baseUser, email: undefined}});

        expect(rowValue('Email')).toBe('—');
    });

    test('given a blank organization name, when rendered, then the em-dash placeholder is shown', () => {
        renderCard({organizationName: '   '});

        expect(rowValue('Organization')).toBe('—');
    });

    test('given a null organization name, when rendered, then the em-dash placeholder is shown', () => {
        renderCard({organizationName: null});

        expect(rowValue('Organization')).toBe('—');
    });

    test('given no assigned venues, when rendered, then the em-dash placeholder is shown', () => {
        renderCard({venueNames: undefined});

        expect(rowValue('Assigned venues')).toBe('—');
    });

    test('given an empty venue list, when rendered, then the em-dash placeholder is shown', () => {
        renderCard({venueNames: []});

        expect(rowValue('Assigned venues')).toBe('—');
    });

    test('given a venue list with blanks, when rendered, then blanks are dropped and the rest joined', () => {
        renderCard({venueNames: ['', '  The Ivy  ', '   ', 'The Oak']});

        expect(rowValue('Assigned venues')).toBe('The Ivy, The Oak');
    });

    test('given every value absent, when rendered, then no row renders an empty cell', () => {
        renderCard({user: {...baseUser, email: undefined}, organizationName: undefined, venueNames: undefined});

        // Value nodes are the em dash, never an empty string.
        expect(screen.getAllByText('—')).toHaveLength(3);
    });
});
