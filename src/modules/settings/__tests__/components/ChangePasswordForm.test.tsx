import {describe, expect, test, vi, beforeEach} from 'vitest';
import {act, fireEvent, render, screen} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import ChangePasswordForm from '@modules/settings/components/ChangePasswordForm';

interface AuthState {
    isPending: boolean;
    error: {code: string; message: string} | null;
}

const {mockChangePassword, mockReset, authState} = vi.hoisted(() => ({
    mockChangePassword: vi.fn(),
    mockReset: vi.fn(),
    authState: {isPending: false, error: null} as AuthState,
}));

vi.mock('@/hooks/account.hooks', () => ({
    useChangePassword: () => ({
        changePassword: mockChangePassword,
        isPending: authState.isPending,
        error: authState.error,
        reset: mockReset,
    }),
}));

function renderForm(): void {
    render(
        <ThemeProvider>
            <ChangePasswordForm />
        </ThemeProvider>
    );
}

function fillPasswords(current: string, next: string, confirm: string): void {
    fireEvent.change(screen.getByLabelText(/^Current password/), {target: {value: current}});
    fireEvent.change(screen.getByLabelText(/^New password/), {target: {value: next}});
    fireEvent.change(screen.getByLabelText(/^Confirm new password/), {target: {value: confirm}});
}

async function submit(): Promise<void> {
    await act(async () => {
        fireEvent.click(screen.getByRole('button', {name: /Update password/}));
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
    return screen.getByRole('button', {name: 'Update password'}).parentElement as HTMLElement;
}

describe('ChangePasswordForm', () => {
    beforeEach(() => {
        mockChangePassword.mockReset();
        mockChangePassword.mockResolvedValue(undefined);
        mockReset.mockReset();
        authState.isPending = false;
        authState.error = null;
    });

    test('given the password surface, when rendered, then all three inputs start hidden', () => {
        renderForm();

        expect(screen.getByLabelText(/^Current password/)).toHaveAttribute('type', 'password');
        expect(screen.getByLabelText(/^New password/)).toHaveAttribute('type', 'password');
        expect(screen.getByLabelText(/^Confirm new password/)).toHaveAttribute('type', 'password');
    });

    test('given a hidden field, when its toggle is clicked twice, then it shows and hides again', () => {
        renderForm();

        const input = screen.getByLabelText(/^Current password/);

        fireEvent.click(screen.getByRole('button', {name: 'Show current password'}));
        expect(input).toHaveAttribute('type', 'text');

        fireEvent.click(screen.getByRole('button', {name: 'Hide current password'}));
        expect(input).toHaveAttribute('type', 'password');
    });

    test('given each field has its own toggle, when one is clicked, then only that field reveals', () => {
        renderForm();

        fireEvent.click(screen.getByRole('button', {name: 'Show new password'}));

        expect(screen.getByLabelText(/^New password/)).toHaveAttribute('type', 'text');
        expect(screen.getByLabelText(/^Current password/)).toHaveAttribute('type', 'password');
        expect(screen.getByLabelText(/^Confirm new password/)).toHaveAttribute('type', 'password');
    });

    test('given the confirmation toggle, when clicked twice, then the confirmation shows and hides again', () => {
        renderForm();

        fireEvent.click(screen.getByRole('button', {name: 'Show confirm password'}));
        expect(screen.getByLabelText(/^Confirm new password/)).toHaveAttribute('type', 'text');

        fireEvent.click(screen.getByRole('button', {name: 'Hide confirm password'}));
        expect(screen.getByLabelText(/^Confirm new password/)).toHaveAttribute('type', 'password');
    });

    test('given a valid triad, when submitted, then the auth change runs with the typed values', async () => {
        renderForm();

        fillPasswords('old-secret', 'new-secret-1', 'new-secret-1');

        await submit();

        expect(mockChangePassword).toHaveBeenCalledWith('old-secret', 'new-secret-1');
    });

    test('given a mismatched confirmation, when submitted, then the confirmation reports it and no change runs', async () => {
        renderForm();

        fillPasswords('old-secret', 'new-secret-1', 'different-1');

        await submit();

        expect(screen.getByText('Passwords do not match')).toBeInTheDocument();
        expect(mockChangePassword).not.toHaveBeenCalled();
    });

    test('given the change settles cleanly, when rendered, then the success banner shows', async () => {
        renderForm();

        fillPasswords('old-secret', 'new-secret-1', 'new-secret-1');

        await submit();

        expect(screen.getByText('Password updated.')).toBeInTheDocument();
    });

    test('given the change settles cleanly, when rendered, then the password fields are cleared', async () => {
        renderForm();

        fillPasswords('old-secret', 'new-secret-1', 'new-secret-1');

        await submit();

        expect(screen.getByLabelText(/^Current password/)).toHaveValue('');
        expect(screen.getByLabelText(/^New password/)).toHaveValue('');
        expect(screen.getByLabelText(/^Confirm new password/)).toHaveValue('');
    });

    test('given a success banner, when the user edits a field again, then the banner is cleared', async () => {
        renderForm();

        fillPasswords('old-secret', 'new-secret-1', 'new-secret-1');

        await submit();

        expect(screen.getByText('Password updated.')).toBeInTheDocument();

        await act(async () => {
            fireEvent.change(screen.getByLabelText(/^New password/), {target: {value: 'another-secret-1'}});
        });

        expect(screen.queryByText('Password updated.')).not.toBeInTheDocument();
    });

    test('given typed passwords and errors, when Reset is clicked, then everything is emptied and nothing is sent', async () => {
        renderForm();
        fillPasswords('old-secret', 'new-secret-1', 'different-1');
        await submit();

        expect(screen.getByText('Passwords do not match')).toBeInTheDocument();

        await act(async () => {
            fireEvent.click(screen.getByRole('button', {name: 'Reset'}));
        });

        expect(screen.getByLabelText(/^Current password/)).toHaveValue('');
        expect(screen.getByLabelText(/^New password/)).toHaveValue('');
        expect(screen.getByLabelText(/^Confirm new password/)).toHaveValue('');
        expect(screen.queryByText('Passwords do not match')).not.toBeInTheDocument();
        expect(mockReset).toHaveBeenCalledTimes(1);
        expect(mockChangePassword).not.toHaveBeenCalled();
    });

    test('given a wrong current password, when rendered, then the message lands on that input', () => {
        authState.error = {code: 'auth/wrong-password', message: 'Incorrect password'};

        renderForm();

        expect(screen.getByText('Incorrect password')).toBeInTheDocument();
        expect(screen.queryByText('Password updated.')).not.toBeInTheDocument();
    });

    test('given a weak new password, when rendered, then the message lands on the new-password input', () => {
        authState.error = {code: 'auth/weak-password', message: 'Password is too weak'};

        renderForm();

        expect(screen.getByText('Password is too weak')).toBeInTheDocument();
    });

    test('given an unattributable failure, when rendered, then it shows at form level', () => {
        authState.error = {code: 'auth/too-many-requests', message: 'Too many attempts'};

        renderForm();

        expect(screen.getByRole('alert')).toHaveTextContent('Too many attempts. Please wait a moment and try again.');
    });

    test('given a still-running change, when rendered, then the form is locked and the button busy', () => {
        authState.isPending = true;

        renderForm();

        expect(screen.getByLabelText(/^Current password/)).toBeDisabled();
        expect(screen.getByLabelText(/^New password/)).toBeDisabled();
        expect(screen.getByLabelText(/^Confirm new password/)).toBeDisabled();

        const button = screen.getByRole('button', {name: 'Update password'});
        const spinner = button.querySelector('.MuiCircularProgress-root');

        expect(button).toBeDisabled();
        expect(spinner).toBeInTheDocument();
        expect(spinner).toHaveStyle({width: '18px', height: '18px'});
        expect(screen.getByRole('button', {name: 'Update password'})).toBe(button);
    });

    // ── Compact dialog-matched geometry ──

    test('given the password surface, when rendered, then all three fields use the compact small size', () => {
        renderForm();

        for (const label of [/^Current password/, /^New password/, /^Confirm new password/]) {
            expect(screen.getByLabelText(label).closest('.MuiInputBase-root')).toHaveClass('MuiInputBase-sizeSmall');
        }
    });

    test('given the field stack, when rendered, then fields and alerts sit on a 12px rhythm', () => {
        renderForm();

        const stack = screen.getByLabelText(/^Current password/).closest('form')?.firstElementChild ?? null;

        expect(classCss(stack)).toContain('margin-top:12px');
    });

    test('given a field, when rendered, then its touch target is 44px at every width', () => {
        renderForm();

        const css = classCss(screen.getByLabelText(/^Current password/).closest('.MuiFormControl-root'));

        expect(css).toContain('min-height:44px');
        expect(css).not.toContain('min-height:40px');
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

    test('given the bar button, when rendered, then it is a small filled submit button with 44px mobile flex', () => {
        renderForm();

        const button = screen.getByRole('button', {name: 'Update password'});
        const css = classCss(button);

        expect(button).toHaveAttribute('type', 'submit');
        expect(button).toHaveClass('MuiButton-sizeSmall', 'MuiButton-contained', 'MuiButton-colorPrimary');
        expect(button.parentElement).toBe(actionBar());
        expect(css).toContain('min-height:44px');
        expect(css).toContain('flex:1');
        expect(css).toContain('@media (min-width:600px)');
        expect(css).toContain('flex:0 0 auto');
    });

    test('given a form-level failure, when rendered, then the alert precedes the action bar', () => {
        authState.error = {code: 'auth/too-many-requests', message: 'Too many attempts'};

        renderForm();

        const bar = actionBar();
        const children = Array.from(bar.parentElement?.children ?? []);

        expect(children.indexOf(screen.getByRole('alert'))).toBeLessThan(children.indexOf(bar));
        expect(children[children.length - 1]).toBe(bar);
        expect(bar.querySelectorAll('button')).toHaveLength(2);
    });

    test('given a successful change, when rendered, then the success alert precedes the action bar', async () => {
        renderForm();
        fillPasswords('old-secret', 'new-secret-1', 'new-secret-1');
        await submit();

        const bar = actionBar();
        const children = Array.from(bar.parentElement?.children ?? []);

        expect(children.indexOf(screen.getByText('Password updated.'))).toBeLessThan(children.indexOf(bar));
        expect(children[children.length - 1]).toBe(bar);
    });

    test('given the password surface, when rendered, then the actions are Reset and Update password', () => {
        renderForm();

        expect(Array.from(actionBar().querySelectorAll('button')).map((button) => button.textContent)).toEqual([
            'Reset',
            'Update password',
        ]);
        expect(screen.queryByRole('button', {name: 'Cancel'})).not.toBeInTheDocument();
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
});
