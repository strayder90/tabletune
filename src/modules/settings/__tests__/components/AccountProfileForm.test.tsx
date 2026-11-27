import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {act, fireEvent, render, screen} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import AccountProfileForm from '@modules/settings/components/AccountProfileForm';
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
            <AccountProfileForm user={user} />
        </ThemeProvider>
    );
}

async function clickButton(name: string): Promise<void> {
    await act(async () => {
        fireEvent.click(screen.getByRole('button', {name}));
    });
}

async function submit(): Promise<void> {
    await clickButton('Save');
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
    return screen.getByRole('button', {name: 'Save'}).parentElement as HTMLElement;
}

describe('AccountProfileForm', () => {
    beforeEach(() => {
        mockMutateAsync.mockReset();
        mockMutateAsync.mockResolvedValue(undefined);
        mutationState.isPending = false;
    });

    test('given a profile, when rendered, then the section heading and seeded inputs appear', () => {
        renderForm();

        expect(screen.getByRole('heading', {name: 'Profile'})).toBeInTheDocument();
        expect(screen.getByLabelText(/First name/)).toHaveValue('Ada');
        expect(screen.getByLabelText(/Last name/)).toHaveValue('Lovelace');
        expect(screen.getByLabelText(/Phone/)).toHaveValue('+1 555 0100');
        expect(screen.getByRole('button', {name: 'Save'})).toBeInTheDocument();
    });

    test('given the optional phone, when rendered, then its help text explains the field', () => {
        renderForm();

        expect(screen.getByText('Optional — used for staff contact only.')).toBeInTheDocument();
    });

    test('given a profile without a phone, when rendered, then the phone input starts empty', () => {
        renderForm({...baseUser, phoneNumber: null});

        expect(screen.getByLabelText(/Phone/)).toHaveValue('');
    });

    test('given edited values, when the form is submitted, then the exact profile write runs', async () => {
        renderForm();

        fireEvent.change(screen.getByLabelText(/First name/), {target: {value: 'Grace'}});
        fireEvent.change(screen.getByLabelText(/Last name/), {target: {value: 'Hopper'}});
        fireEvent.change(screen.getByLabelText(/Phone/), {target: {value: '+1 555 0199'}});

        await submit();

        expect(mockMutateAsync).toHaveBeenCalledWith({
            userId: 'user-1',
            data: {
                firstName: 'Grace',
                lastName: 'Hopper',
                phoneNumber: '+1 555 0199',
                updatedBy: 'user-1',
            },
        });
    });

    test('given an invalid phone, when submitted, then no inline phone error appears and the write succeeds with null', async () => {
        renderForm();

        fireEvent.change(screen.getByLabelText(/Phone/), {target: {value: 'call me'}});

        await submit();

        expect(screen.queryByText('Enter a valid phone number')).not.toBeInTheDocument();
        expect(mockMutateAsync).toHaveBeenCalledWith({
            userId: 'user-1',
            data: {
                firstName: 'Ada',
                lastName: 'Lovelace',
                phoneNumber: null,
                updatedBy: 'user-1',
            },
        });
    });

    test('given a blank first name, when submitted, then the field reports its error and no write runs', async () => {
        renderForm();

        fireEvent.change(screen.getByLabelText(/First name/), {target: {value: '   '}});

        await submit();

        expect(screen.getByText('First name is required')).toBeInTheDocument();
        expect(mockMutateAsync).not.toHaveBeenCalled();
    });

    test('given the write resolves, when the form settles, then the success banner shows', async () => {
        renderForm();

        await submit();

        expect(screen.getByText('Profile updated.')).toBeInTheDocument();
    });

    test('given the write fails, when the form settles, then the failure message is shown', async () => {
        mockMutateAsync.mockRejectedValue(new Error('Permission denied'));

        renderForm();

        await submit();

        expect(screen.getByText('Permission denied')).toBeInTheDocument();
        expect(screen.queryByText('Profile updated.')).not.toBeInTheDocument();
    });

    test('given a still-running write, when rendered, then the form is locked and the button busy', () => {
        mutationState.isPending = true;

        renderForm();

        expect(screen.getByLabelText(/First name/)).toBeDisabled();
        expect(screen.getByLabelText(/Last name/)).toBeDisabled();
        expect(screen.getByLabelText(/Phone/)).toBeDisabled();
        expect(screen.getByRole('button', {name: 'Reset'})).toBeDisabled();

        const button = screen.getByRole('button', {name: 'Save'});

        expect(button).toBeDisabled();
        expect(button.querySelector('.MuiCircularProgress-root')).toBeInTheDocument();
    });

    // ── Dialog geometry, inline (no modal) ──

    test('given the profile card, when rendered, then all three fields use the compact small size', () => {
        renderForm();

        for (const label of [/First name/, /Last name/, /Phone/]) {
            expect(screen.getByLabelText(label).closest('.MuiInputBase-root')).toHaveClass('MuiInputBase-sizeSmall');
        }
    });

    test('given the field stack, when rendered, then fields are separated by 12px with no per-field margins', () => {
        renderForm();

        const fieldStack = screen.getByLabelText(/First name/).closest('.MuiFormControl-root')?.parentElement;

        expect(classCss(fieldStack)).toContain('margin-top:12px');
        expect(fieldStack?.children).toHaveLength(4);
    });

    test('given the action bar, when rendered, then it is divided with a token-coloured top border', () => {
        renderForm();

        const barCss = classCss(actionBar());

        expect(barCss).toContain('border-top:1px solid');
        expect(barCss).toContain('border-color:#313949');
        expect(barCss).toContain('margin-top:12px');
        expect(barCss).toContain('padding-top:12px');
        expect(barCss).not.toContain('rgba(255, 255, 255, 0.22)');
    });

    test('given the action bar, when rendered, then it has only Reset then Save with no Cancel or dialog', () => {
        renderForm();

        const buttons = Array.from(actionBar().querySelectorAll('button'));

        expect(buttons.map((button) => button.textContent)).toEqual(['Reset', 'Save']);
        expect(screen.queryByRole('button', {name: 'Cancel'})).not.toBeInTheDocument();
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    test('given the two actions, when rendered, then both are small outlined buttons with reset warning and save primary', () => {
        renderForm();

        const reset = screen.getByRole('button', {name: 'Reset'});
        const save = screen.getByRole('button', {name: 'Save'});

        expect(reset).toHaveAttribute('type', 'button');
        expect(reset).toHaveClass('MuiButton-sizeSmall', 'MuiButton-outlined', 'MuiButton-colorWarning');
        expect(save).toHaveAttribute('type', 'submit');
        expect(save).toHaveClass('MuiButton-sizeSmall', 'MuiButton-outlined', 'MuiButton-colorPrimary');
        expect(document.querySelectorAll('.MuiButton-contained')).toHaveLength(0);
    });

    test('given a mobile viewport, when rendered, then Reset and Save share one inline row with 44px tall buttons', () => {
        renderForm();

        const bar = actionBar();
        const buttons = Array.from(bar.querySelectorAll('button'));

        expect(classCss(bar)).toContain('flex-direction:row');
        expect(classCss(bar)).toContain('gap:8px');
        expect(classCss(bar)).not.toContain('column-reverse');
        expect(buttons.every((button) => button.parentElement === bar)).toBe(true);

        for (const button of buttons) {
            expect(classCss(button)).toContain('min-height:44px');
            expect(classCss(button)).toContain('flex:1');
        }
    });

    test('given a tablet viewport, when rendered, then the shared row right-aligns with natural-width buttons', () => {
        renderForm();

        const barCss = classCss(actionBar());
        const saveCss = classCss(screen.getByRole('button', {name: 'Save'}));

        expect(barCss).toContain('flex-direction:row');
        expect(barCss).toContain('justify-content:flex-end');
        expect(barCss).not.toContain('column-reverse');
        expect(saveCss).toContain('@media (min-width:600px)');
        expect(saveCss).toContain('flex:0 0 auto');
    });

    test('given the form controls, when read in DOM order, then tab order is first name, last name, phone, Reset, Save', () => {
        renderForm();

        const focusables = Array.from(document.querySelectorAll('form input, form button'));

        expect(focusables).toEqual([
            screen.getByLabelText(/First name/),
            screen.getByLabelText(/Last name/),
            screen.getByLabelText(/Phone/),
            screen.getByRole('button', {name: 'Reset'}),
            screen.getByRole('button', {name: 'Save'}),
        ]);
    });

    // ── Reset semantics (local only) ──

    test('given edited values, when Reset is clicked, then the user values are restored without a write', async () => {
        renderForm();

        fireEvent.change(screen.getByLabelText(/First name/), {target: {value: 'Grace'}});
        fireEvent.change(screen.getByLabelText(/Phone/), {target: {value: '+1 555 0199'}});

        await clickButton('Reset');

        expect(screen.getByLabelText(/First name/)).toHaveValue('Ada');
        expect(screen.getByLabelText(/Last name/)).toHaveValue('Lovelace');
        expect(screen.getByLabelText(/Phone/)).toHaveValue('+1 555 0100');
        expect(mockMutateAsync).not.toHaveBeenCalled();
    });

    test('given a field error, when Reset is clicked, then the error is cleared without a write', async () => {
        renderForm();

        fireEvent.change(screen.getByLabelText(/First name/), {target: {value: '   '}});
        await submit();
        expect(screen.getByText('First name is required')).toBeInTheDocument();

        await clickButton('Reset');

        expect(screen.queryByText('First name is required')).not.toBeInTheDocument();
        expect(screen.getByLabelText(/First name/)).toHaveValue('Ada');
        expect(mockMutateAsync).not.toHaveBeenCalled();
    });

    test('given a success alert, when Reset is clicked, then the alert is cleared', async () => {
        renderForm();

        await submit();
        expect(screen.getByText('Profile updated.')).toBeInTheDocument();

        await clickButton('Reset');

        expect(screen.queryByText('Profile updated.')).not.toBeInTheDocument();
    });

    test('given a failure alert, when Reset is clicked, then the alert is cleared', async () => {
        mockMutateAsync.mockRejectedValue(new Error('Permission denied'));
        renderForm();

        await submit();
        expect(screen.getByText('Permission denied')).toBeInTheDocument();

        await clickButton('Reset');

        expect(screen.queryByText('Permission denied')).not.toBeInTheDocument();
    });
});
