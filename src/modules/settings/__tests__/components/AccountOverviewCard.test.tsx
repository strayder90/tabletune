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
    phoneNumber: '+1 555 0100',
    role: 'manager',
    venueIds: ['venue-1'],
    isActive: true,
    createdAt: '',
    updatedAt: '',
    createdBy: null,
    updatedBy: null,
};

/** An account from before the email address was stored with it. */
const userWithoutEmail: AppUser = {...baseUser, email: undefined as unknown as string};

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

/** The Stack that holds one label/value pair. */
function rowStack(label: string): HTMLElement {
    return screen.getByText(label).parentElement as HTMLElement;
}

/** The whole row: the icon and the pair. It carries the divider. */
function dividedRow(label: string): HTMLElement {
    return rowStack(label).parentElement as HTMLElement;
}

/** Only the Emotion rules generated for this element (plus their media-query prefix). */
function classCss(element: Element | null): string {
    if (!element) {
        return '';
    }

    const css = [...document.querySelectorAll('style[data-emotion]')]
        .map((tag) => tag.textContent ?? '')
        .join('\n');
    const chunks: string[] = [];

    for (const cls of Array.from(element.classList).filter((name) => name.startsWith('css-'))) {
        const escaped = cls.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        let idx = css.indexOf(`.${escaped}{`);

        while (idx !== -1) {
            const body = css.slice(idx, css.indexOf('}', idx) + 1);
            const prefix = css.slice(Math.max(0, idx - 200), idx);
            const mediaIdx = prefix.lastIndexOf('@media');
            const media = mediaIdx !== -1 && !prefix.slice(mediaIdx).includes('}') ? prefix.slice(mediaIdx) : '';

            chunks.push(`${media}${body}`);
            idx = css.indexOf(`.${escaped}{`, idx + 1);
        }
    }

    return chunks.join('\n');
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
        renderCard({user: userWithoutEmail});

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
        renderCard({user: userWithoutEmail, organizationName: undefined, venueNames: undefined});

        // Value nodes are the em dash, never an empty string.
        expect(screen.getAllByText('—')).toHaveLength(3);
    });

    // ── Divided read-only rows ──

    test('given the four rows, when rendered, then only rows two through four carry a top divider', () => {
        renderCard();

        const labels = ['Email', 'Role', 'Organization', 'Assigned venues'];
        const rowCss = labels.map((label) => classCss(dividedRow(label)));

        expect(rowCss[0]).not.toContain('border-top');
        expect(rowCss[1]).toContain('border-top:1px solid');
        expect(rowCss[2]).toContain('border-top:1px solid');
        expect(rowCss[3]).toContain('border-top:1px solid');
        expect(rowCss.every((css) => !css.includes('border-bottom'))).toBe(true);
    });

    test('given a divided row, when rendered, then the separator uses the divider token and 12px padding', () => {
        renderCard();

        const css = classCss(dividedRow('Role'));

        expect(css).toContain('border-color:#313949');
        expect(css).toContain('padding-top:12px');
        expect(css).not.toContain('rgba(');
    });

    test('given the row presentation, when rendered, then label and value stay adjacent with no divider element', () => {
        renderCard();

        for (const label of ['Email', 'Role', 'Organization', 'Assigned venues']) {
            const row = rowStack(label);

            expect(row.children).toHaveLength(2);
            expect(row.children[0]).toBe(screen.getByText(label));
            expect(row.children[1]).toHaveTextContent(rowValue(label));
        }

        expect(document.querySelector('hr, .MuiDivider-root')).not.toBeInTheDocument();
    });

    test('given a row, when rendered, then it keeps the responsive stacked-to-inline layout', () => {
        renderCard();

        const css = classCss(rowStack('Email'));

        expect(css).toContain('flex-direction:column');
        expect(css).toContain('@media (min-width:600px)');
        expect(css).toContain('flex-direction:row');
    });
});
