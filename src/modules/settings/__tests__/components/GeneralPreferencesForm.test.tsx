import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {act, fireEvent, render, screen, within} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import GeneralPreferencesForm from '@modules/settings/components/GeneralPreferencesForm';
import type {AppUser} from '@/types/firestore';

const {mockMutateAsync, mutationState} = vi.hoisted(() => ({
    mockMutateAsync: vi.fn(),
    mutationState: {isPending: false},
}));

vi.mock('@/hooks/users.hooks', () => ({
    useUpdateUser: () => ({mutateAsync: mockMutateAsync, isPending: mutationState.isPending}),
}));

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

function renderForm(user: AppUser = baseUser): void {
    render(
        <ThemeProvider>
            <GeneralPreferencesForm user={user} />
        </ThemeProvider>
    );
}

async function selectOption(label: string, optionText: string): Promise<void> {
    fireEvent.mouseDown(screen.getByLabelText(label));

    const listbox = await screen.findByRole('listbox', {hidden: true});

    fireEvent.click(within(listbox).getByText(optionText));
}

async function submit(): Promise<void> {
    await act(async () => {
        fireEvent.click(screen.getByRole('button', {name: /Save preferences/}));
    });
}

/** Emotion rules (with their media-query context) generated for one element's classes. */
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
        const pattern = new RegExp(`\\.${escaped}[^{]*\\{[^}]*\\}`, 'g');

        for (const match of css.matchAll(pattern)) {
            const start = match.index ?? 0;
            const prefix = css.slice(Math.max(0, start - 200), start);
            const mediaIdx = prefix.lastIndexOf('@media');
            const media = mediaIdx !== -1 && !prefix.slice(mediaIdx).includes('}') ? prefix.slice(mediaIdx) : '';

            chunks.push(`${media}${match[0]}`);
        }
    }

    return chunks.join('\n');
}

function actionBar(): HTMLElement {
    return screen.getByRole('button', {name: 'Save preferences'}).parentElement as HTMLElement;
}

describe('GeneralPreferencesForm', () => {
    beforeEach(() => {
        mockMutateAsync.mockReset();
        mockMutateAsync.mockResolvedValue(undefined);
        mutationState.isPending = false;
    });

    test('given a profile without preferences, when rendered, then each select shows the documented default', () => {
        renderForm();

        expect(screen.getByLabelText('Timezone')).toHaveTextContent('UTC');
        expect(screen.getByLabelText('Currency')).toHaveTextContent('USD — US Dollar');
        expect(screen.getByLabelText('Date format')).toHaveTextContent('MMM D, YYYY (Jan 5, 2026)');
    });

    test('given stored preferences, when rendered, then the selects display the stored values', () => {
        renderForm({
            ...baseUser,
            preferences: {timezone: 'Europe/London', currency: 'EUR', dateFormat: 'DD/MM/YYYY'},
        });

        expect(screen.getByLabelText('Timezone')).toHaveTextContent('London (GMT/BST)');
        expect(screen.getByLabelText('Currency')).toHaveTextContent('EUR — Euro');
        expect(screen.getByLabelText('Date format')).toHaveTextContent('DD/MM/YYYY (05/01/2026)');
    });

    test('given a profile without preferences, when submitted, then the defaults are written', async () => {
        renderForm();

        await submit();

        expect(mockMutateAsync).toHaveBeenCalledWith({
            userId: 'user-1',
            data: {
                preferences: {timezone: 'UTC', currency: 'USD', dateFormat: 'MMM D, YYYY'},
                updatedBy: 'user-1',
            },
        });
    });

    test('given a changed timezone, when submitted, then the selection replaces only that preference', async () => {
        renderForm();

        await selectOption('Timezone', 'Tokyo (JST)');

        await submit();

        expect(mockMutateAsync.mock.calls[0][0].data.preferences).toEqual({
            timezone: 'Asia/Tokyo',
            currency: 'USD',
            dateFormat: 'MMM D, YYYY',
        });
    });

    test('given a changed currency, when submitted, then the selection replaces only that preference', async () => {
        renderForm();

        await selectOption('Currency', 'JPY — Japanese Yen');

        await submit();

        expect(mockMutateAsync.mock.calls[0][0].data.preferences.currency).toBe('JPY');
    });

    test('given the write resolves, when the form settles, then the success banner shows', async () => {
        renderForm();

        await submit();

        expect(screen.getByText('Preferences saved.')).toBeInTheDocument();
    });

    test('given the write fails, when the form settles, then the failure message is shown', async () => {
        mockMutateAsync.mockRejectedValue(new Error('Quota exceeded'));

        renderForm();

        await submit();

        expect(screen.getByText('Quota exceeded')).toBeInTheDocument();
        expect(screen.queryByText('Preferences saved.')).not.toBeInTheDocument();
    });

    test('given an unknown stored date format, when rendered, then only that select falls back', () => {
        renderForm({...baseUser, preferences: {timezone: 'Europe/London', currency: 'EUR', dateFormat: 'D/M/YYYY' as never}});

        // A stored value outside the allow-list falls back to the default.
        expect(screen.getByLabelText('Timezone')).toHaveTextContent('London (GMT/BST)');
        expect(screen.getByLabelText('Date format')).toHaveTextContent('MMM D, YYYY (Jan 5, 2026)');
    });

    test('given a still-running write, when rendered, then every control is locked and the button busy', () => {
        mutationState.isPending = true;

        renderForm();

        expect(screen.getByRole('combobox', {name: 'Timezone'})).toHaveAttribute('aria-disabled', 'true');
        expect(screen.getByRole('combobox', {name: 'Currency'})).toHaveAttribute('aria-disabled', 'true');
        expect(screen.getByRole('combobox', {name: 'Date format'})).toHaveAttribute('aria-disabled', 'true');

        const button = screen.getByRole('button', {name: 'Save preferences'});
        const spinner = button.querySelector('.MuiCircularProgress-root');

        expect(button).toBeDisabled();
        expect(spinner).toBeInTheDocument();
        expect(spinner).toHaveStyle({width: '18px', height: '18px'});
        expect(screen.getByRole('button', {name: 'Save preferences'})).toBe(button);
    });

    // ── Compact dialog-matched geometry ──

    test('given the preferences surface, when rendered, then all three selects use the compact small size', () => {
        renderForm();

        for (const label of ['Timezone', 'Currency', 'Date format']) {
            expect(screen.getByLabelText(label).closest('.MuiInputBase-root')).toHaveClass('MuiInputBase-sizeSmall');
        }
    });

    test('given the select stack, when rendered, then controls sit on a 12px rhythm', () => {
        renderForm();

        const stack = screen.getByLabelText('Timezone').closest('.MuiFormControl-root')?.parentElement;

        expect(classCss(stack)).toContain('margin-top:12px');
        expect(stack?.children).toHaveLength(4);
    });

    test('given a select, when rendered, then its touch target stays 44px on mobile and 40px from md', () => {
        renderForm();

        const css = classCss(screen.getByLabelText('Timezone').closest('.MuiFormControl-root'));

        expect(css).toContain('min-height:44px');
        expect(css).toContain('@media (min-width:900px)');
        expect(css).toContain('min-height:40px');
    });

    test('given the action bar, when rendered, then it is a divided right-aligned inline row', () => {
        renderForm();

        const css = classCss(actionBar());

        expect(css).toContain('flex-direction:row');
        expect(css).toContain('justify-content:flex-end');
        expect(css).toContain('gap:8px');
        expect(css).toContain('border-top:1px solid');
        expect(css).toContain('border-color:#313949');
        expect(css).toContain('margin-top:12px');
        expect(css).toContain('padding-top:12px');
        expect(css).not.toContain('column-reverse');
        expect(css).not.toContain('flex-direction:column');
    });

    test('given the bar button, when rendered, then it is small outlined primary with 44px mobile flex', () => {
        renderForm();

        const button = screen.getByRole('button', {name: 'Save preferences'});
        const css = classCss(button);

        expect(button).toHaveAttribute('type', 'submit');
        expect(button).toHaveClass('MuiButton-sizeSmall', 'MuiButton-outlined', 'MuiButton-colorPrimary');
        expect(button.parentElement).toBe(actionBar());
        expect(css).toContain('min-height:44px');
        expect(css).toContain('flex:1');
        expect(css).toContain('@media (min-width:600px)');
        expect(css).toContain('flex:0 0 auto');
        expect(document.querySelector('.MuiButton-contained')).not.toBeInTheDocument();
    });

    test('given a failed save, when rendered, then the alert precedes the single action bar', async () => {
        mockMutateAsync.mockRejectedValue(new Error('Quota exceeded'));

        renderForm();
        await submit();

        const bar = actionBar();
        const children = Array.from(bar.parentElement?.children ?? []);

        expect(children.indexOf(screen.getByText('Quota exceeded'))).toBeLessThan(children.indexOf(bar));
        expect(children[children.length - 1]).toBe(bar);
        expect(bar.querySelectorAll('button')).toHaveLength(1);
    });

    test('given a successful save, when rendered, then the success alert precedes the action bar', async () => {
        renderForm();
        await submit();

        const bar = actionBar();
        const children = Array.from(bar.parentElement?.children ?? []);

        expect(children.indexOf(screen.getByText('Preferences saved.'))).toBeLessThan(children.indexOf(bar));
        expect(children[children.length - 1]).toBe(bar);
    });

    test('given the preferences surface, when rendered, then Save preferences is the only action', () => {
        renderForm();

        expect(Array.from(actionBar().querySelectorAll('button')).map((button) => button.textContent)).toEqual([
            'Save preferences',
        ]);
        expect(screen.queryByRole('button', {name: 'Cancel'})).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Reset'})).not.toBeInTheDocument();
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
});
