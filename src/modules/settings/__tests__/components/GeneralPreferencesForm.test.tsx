import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {act, fireEvent, render, screen, waitFor, within} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import GeneralPreferencesForm from '@modules/settings/components/GeneralPreferencesForm';
import type {AppUser} from '@/types/firestore';
import {getVenueTimeZoneOptions} from '@/utils/venue-timezones';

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

function press(field: HTMLElement): void {
    fireEvent.mouseDown(field);
    fireEvent.mouseUp(field);
}

async function selectOption(label: string, optionText: string): Promise<void> {
    press(screen.getByLabelText(label));

    const listbox = await screen.findByRole('listbox', {hidden: true});

    fireEvent.click(within(listbox).getByText(optionText));
}

function pickTimezone(search: string, zone: string): void {
    const input = screen.getByRole('combobox', {name: 'Timezone'});

    fireEvent.focus(input);
    fireEvent.change(input, {target: {value: search}});
    fireEvent.click(screen.getByRole('option', {name: zone}));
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

        expect(screen.getByLabelText('Timezone')).toHaveValue('UTC');
        expect(screen.getByLabelText('Currency')).toHaveTextContent('EUR — Euro');
        expect(screen.getByLabelText('Date format')).toHaveTextContent('DD/MM/YYYY (05/01/2026)');
    });

    test('given stored preferences, when rendered, then the selects display the stored values', () => {
        renderForm({
            ...baseUser,
            preferences: {timezone: 'Europe/London', currency: 'GBP', dateFormat: 'YYYY-MM-DD'},
        });

        expect(screen.getByLabelText('Timezone')).toHaveValue('Europe/London');
        expect(screen.getByLabelText('Currency')).toHaveTextContent('GBP — British Pound');
        expect(screen.getByLabelText('Date format')).toHaveTextContent('YYYY-MM-DD (2026-01-05)');
    });

    test('given a profile without preferences, when submitted, then the defaults are written', async () => {
        renderForm();

        await submit();

        expect(mockMutateAsync).toHaveBeenCalledWith({
            userId: 'user-1',
            data: {
                preferences: {timezone: 'UTC', currency: 'EUR', dateFormat: 'DD/MM/YYYY'},
                updatedBy: 'user-1',
            },
        });
    });

    test('given a changed timezone, when submitted, then the selection replaces only that preference', async () => {
        renderForm();

        pickTimezone('Serbia', 'Europe/Belgrade');

        await submit();

        expect(mockMutateAsync.mock.calls[0][0].data.preferences).toEqual({
            timezone: 'Europe/Belgrade',
            currency: 'EUR',
            dateFormat: 'DD/MM/YYYY',
        });
    });

    test('given the timezone list, when opened, then it offers exactly the zones of the venue form', async () => {
        renderForm();

        press(screen.getByRole('combobox', {name: 'Timezone'}));
        await screen.findByRole('listbox');

        expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(getVenueTimeZoneOptions());
    });

    test('given a timezone field that already has focus, when pressed again, then typing replaces the zone', async () => {
        renderForm();

        const input = screen.getByRole<HTMLInputElement>('combobox', {name: 'Timezone'});

        press(input);
        await screen.findByRole('listbox');
        fireEvent.keyDown(input, {key: 'Escape'});
        input.setSelectionRange(1, 1);
        press(input);

        await waitFor(() => expect([input.selectionStart, input.selectionEnd]).toEqual([0, 'UTC'.length]));
    });

    test.each(['Timezone', 'Currency', 'Date format'])('given a press on %s, when it has not ended yet, then the list stays closed', async (name) => {
        renderForm();

        const field = screen.getByRole('combobox', {name});

        // The field may move as its list opens; opening mid-press would let the release pick an option.
        fireEvent.mouseDown(field);
        expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

        fireEvent.mouseUp(field);
        expect(await screen.findByRole('listbox')).toBeInTheDocument();
    });

    test('given a saved timezone the list no longer offers, when another preference is saved, then the timezone is kept', async () => {
        renderForm({...baseUser, preferences: {timezone: 'Asia/Tokyo'}});

        expect(screen.getByLabelText('Timezone')).toHaveValue('Asia/Tokyo');

        await selectOption('Currency', 'JPY — Japanese Yen');
        await submit();

        expect(mockMutateAsync.mock.calls[0][0].data.preferences).toEqual(
            expect.objectContaining({timezone: 'Asia/Tokyo', currency: 'JPY'})
        );
    });

    test('given a changed currency, when submitted, then the selection replaces only that preference', async () => {
        renderForm();

        await selectOption('Currency', 'JPY — Japanese Yen');

        await submit();

        expect(mockMutateAsync.mock.calls[0][0].data.preferences.currency).toBe('JPY');
    });

    test('given stored preferences, when Reset is clicked, then the defaults are selected and written only on save', async () => {
        renderForm({
            ...baseUser,
            preferences: {timezone: 'Asia/Tokyo', currency: 'JPY', dateFormat: 'YYYY-MM-DD'},
        });

        await act(async () => {
            fireEvent.click(screen.getByRole('button', {name: 'Reset'}));
        });

        expect(screen.getByLabelText('Timezone')).toHaveValue('UTC');
        expect(screen.getByLabelText('Currency')).toHaveTextContent('EUR — Euro');
        expect(screen.getByLabelText('Date format')).toHaveTextContent('DD/MM/YYYY (05/01/2026)');
        expect(mockMutateAsync).not.toHaveBeenCalled();

        await submit();

        expect(mockMutateAsync.mock.calls[0][0].data.preferences).toEqual({
            timezone: 'UTC',
            currency: 'EUR',
            dateFormat: 'DD/MM/YYYY',
        });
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
        expect(screen.getByLabelText('Timezone')).toHaveValue('Europe/London');
        expect(screen.getByLabelText('Date format')).toHaveTextContent('DD/MM/YYYY (05/01/2026)');
    });

    test('given a still-running write, when rendered, then every control is locked and the button busy', () => {
        mutationState.isPending = true;

        renderForm();

        expect(screen.getByRole('combobox', {name: 'Timezone'})).toBeDisabled();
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

    test('given the preferences surface, when rendered, then all three fields use the compact small size', () => {
        renderForm();

        for (const label of ['Timezone', 'Currency', 'Date format']) {
            expect(screen.getByLabelText(label).closest('.MuiInputBase-root')).toHaveClass('MuiInputBase-sizeSmall');
        }
    });

    test('given the select stack, when rendered, then controls sit on a 12px rhythm', () => {
        renderForm();

        const stack = screen.getByLabelText('Timezone').closest('form')?.firstElementChild ?? null;

        expect(classCss(stack)).toContain('margin-top:12px');
        expect(stack?.children).toHaveLength(4);
    });

    test('given a select, when rendered, then its touch target is 44px at every width', () => {
        renderForm();

        const css = classCss(screen.getByLabelText('Timezone').closest('.MuiFormControl-root'));

        expect(css).toContain('min-height:44px');
        expect(css).not.toContain('min-height:40px');
    });

    test('given the action bar, when rendered, then it is a right-aligned inline row without a divider', () => {
        renderForm();

        const css = classCss(actionBar());

        expect(css).toContain('flex-direction:row');
        expect(css).toContain('justify-content:flex-end');
        expect(css).toContain('gap:8px');
        expect(css).toContain('border-top:0');
        expect(css).toContain('margin-top:12px');
        expect(css).toContain('padding-top:12px');
        expect(css).not.toContain('column-reverse');
        expect(css).not.toContain('flex-direction:column');
    });

    test('given the bar button, when rendered, then it is a small filled submit button with 44px mobile flex', () => {
        renderForm();

        const button = screen.getByRole('button', {name: 'Save preferences'});
        const css = classCss(button);

        expect(button).toHaveAttribute('type', 'submit');
        expect(button).toHaveClass('MuiButton-sizeSmall', 'MuiButton-contained', 'MuiButton-colorPrimary');
        expect(button.parentElement).toBe(actionBar());
        expect(css).toContain('min-height:44px');
        expect(css).toContain('flex:1');
        expect(css).toContain('@media (min-width:600px)');
        expect(css).toContain('flex:0 0 auto');
    });

    test('given a failed save, when rendered, then the alert precedes the action bar', async () => {
        mockMutateAsync.mockRejectedValue(new Error('Quota exceeded'));

        renderForm();
        await submit();

        const bar = actionBar();
        const children = Array.from(bar.parentElement?.children ?? []);

        expect(children.indexOf(screen.getByText('Quota exceeded'))).toBeLessThan(children.indexOf(bar));
        expect(children[children.length - 1]).toBe(bar);
        expect(bar.querySelectorAll('button')).toHaveLength(2);
    });

    test('given a successful save, when rendered, then the success alert precedes the action bar', async () => {
        renderForm();
        await submit();

        const bar = actionBar();
        const children = Array.from(bar.parentElement?.children ?? []);

        expect(children.indexOf(screen.getByText('Preferences saved.'))).toBeLessThan(children.indexOf(bar));
        expect(children[children.length - 1]).toBe(bar);
    });

    test('given the preferences surface, when rendered, then the actions are Reset and Save preferences', () => {
        renderForm();

        expect(Array.from(actionBar().querySelectorAll('button')).map((button) => button.textContent)).toEqual([
            'Reset',
            'Save preferences',
        ]);
        expect(screen.queryByRole('button', {name: 'Cancel'})).not.toBeInTheDocument();
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
});
