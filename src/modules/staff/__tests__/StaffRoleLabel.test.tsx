import {render, screen} from '@testing-library/react';
import {describe, expect, test} from 'vitest';

import StaffRoleLabel from '@modules/staff/components/StaffRoleLabel';
import type {StaffMember} from '@modules/staff/types';

describe('the role of a team member', () => {
    test.each([
        ['the name of a role the owner made', {role: 'staff', customRole: {id: 'sommelier', name: 'Sommelier'}}, 'Sommelier'],
        ['the built-in role', {role: 'hostess'}, 'Hostess'],
        ['plain staff for a profile without a role', {}, 'Staff'],
    ] as [string, Partial<StaffMember>, string][])('shows %s', (_, member, name) => {
        render(<StaffRoleLabel {...member} />);
        expect(screen.getByText(name)).toBeInTheDocument();
    });

    test('still draws a person whose role this version of the app does not know', () => {
        const {container} = render(<StaffRoleLabel role={'sommelier' as StaffMember['role']} />);

        expect(container.querySelector('svg')).toBeInTheDocument();
    });
});
