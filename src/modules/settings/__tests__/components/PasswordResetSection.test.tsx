import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {fireEvent, render, screen} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import PasswordResetSection from '@modules/settings/components/PasswordResetSection';

const mockState = vi.hoisted(() => ({
    sendReset: vi.fn(),
    isPending: false,
    error: null as string | null,
    isSent: false,
}));

vi.mock('@modules/settings/hooks/useSendPasswordReset', () => ({
    useSendPasswordReset: () => ({
        sendReset: mockState.sendReset,
        isPending: mockState.isPending,
        error: mockState.error,
        isSent: mockState.isSent,
    }),
}));

const ACCOUNT_EMAIL = 'ada@tabletune.test';

function renderSection(email: string = ACCOUNT_EMAIL): void {
    render(
        <ThemeProvider>
            <PasswordResetSection email={email} />
        </ThemeProvider>
    );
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
    return screen.getByRole('button', {name: 'Send reset link'}).parentElement as HTMLElement;
}

describe('PasswordResetSection', () => {
    beforeEach(() => {
        mockState.sendReset.mockReset();
        mockState.isPending = false;
        mockState.error = null;
        mockState.isSent = false;
    });

    test('given the account address, when rendered, then the copy names the destination inbox', () => {
        renderSection();

        expect(
            screen.getByText(
                `We will email a password reset link to ${ACCOUNT_EMAIL}. Use it if you would rather set your new password from your inbox.`
            )
        ).toBeInTheDocument();
    });

    test('given the reset surface, when the button is clicked, then the reset is requested', () => {
        renderSection();

        fireEvent.click(screen.getByRole('button', {name: 'Send reset link'}));

        expect(mockState.sendReset).toHaveBeenCalledTimes(1);
    });

    test('given a failed send, when rendered, then the failure is surfaced', () => {
        mockState.error = 'Network error';

        renderSection();

        expect(screen.getByText('Network error')).toBeInTheDocument();
    });

    test('given a settled send, when rendered, then the success names the exact inbox', () => {
        mockState.isSent = true;

        renderSection();

        expect(screen.getByText(`Reset link sent to ${ACCOUNT_EMAIL}.`)).toBeInTheDocument();
    });

    test('given a still-running send, when rendered, then the button is disabled and shows a spinner', () => {
        mockState.isPending = true;

        renderSection();

        const button = screen.getByRole('button', {name: 'Send reset link'});
        const spinner = button.querySelector('.MuiCircularProgress-root');

        expect(button).toBeDisabled();
        expect(spinner).toBeInTheDocument();
        expect(spinner).toHaveStyle({width: '18px', height: '18px'});
        expect(screen.getByRole('button', {name: 'Send reset link'})).toBe(button);
    });

    // ── Compact dialog-matched geometry ──

    test('given the reset surface, when rendered, then copy and button share the 12px rhythm', () => {
        renderSection();

        const copy = screen.getByText(
            `We will email a password reset link to ${ACCOUNT_EMAIL}. Use it if you would rather set your new password from your inbox.`
        );

        expect(copy).toHaveClass('MuiTypography-body2');
        expect(classCss(copy.parentElement)).toContain('margin-top:12px');
        expect(copy.parentElement?.children).toHaveLength(2);
    });

    test('given the action bar, when rendered, then it is a divided right-aligned inline row', () => {
        renderSection();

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

    test('given the lone bar button, when rendered, then it is small outlined with 44px mobile flex', () => {
        renderSection();

        const button = screen.getByRole('button', {name: 'Send reset link'});
        const css = classCss(button);

        expect(button).toHaveClass('MuiButton-sizeSmall', 'MuiButton-outlined');
        expect(button).not.toHaveAttribute('type', 'submit');
        expect(button.parentElement).toBe(actionBar());
        expect(css).toContain('min-height:44px');
        expect(css).toContain('flex:1');
        expect(css).toContain('@media (min-width:600px)');
        expect(css).toContain('flex:0 0 auto');
        expect(document.querySelector('.MuiButton-contained')).not.toBeInTheDocument();
    });

    test('given a failure or a success, when rendered, then the alert precedes the single action bar', () => {
        mockState.error = 'Network error';
        mockState.isSent = true;

        renderSection();

        const bar = actionBar();
        const children = Array.from(bar.parentElement?.children ?? []);

        expect(children.indexOf(screen.getByText('Network error'))).toBeLessThan(children.indexOf(bar));
        expect(children.indexOf(screen.getByText(`Reset link sent to ${ACCOUNT_EMAIL}.`))).toBeLessThan(
            children.indexOf(bar)
        );
        expect(children[children.length - 1]).toBe(bar);
    });

    test('given the reset surface, when rendered, then Send reset link is the only action', () => {
        renderSection();

        expect(Array.from(actionBar().querySelectorAll('button')).map((button) => button.textContent)).toEqual([
            'Send reset link',
        ]);
        expect(screen.queryByRole('button', {name: 'Cancel'})).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Reset'})).not.toBeInTheDocument();
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(actionBar().closest('form')).toBeNull();
    });
});
