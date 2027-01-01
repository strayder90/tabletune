import {act, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {FirestoreServiceError} from '@/services/errors';
import ErrorDetails from '@modules/app/components/ErrorDetails';
import {toAppError} from '@utils/errors/appError';
import {printError} from '@utils/errors/describeError';
import {ThemeProvider} from '@utils/mui';

const fail = () => toAppError(new FirestoreServiceError('permission-denied', 'Denied at guestProfiles/Ada'), 'load-events');
const show = (error = fail()) => render(<ThemeProvider><ErrorDetails key={error.reference} error={error} /></ThemeProvider>);
const open = () => fireEvent.click(screen.getByRole('button', {name: 'Show details'}));
const copy = async () => { await act(async () => { fireEvent.click(screen.getByRole('button', {name: 'Copy details'})); }); };

describe('ErrorDetails', () => {
    const writeText = vi.fn();

    beforeEach(() => {
        writeText.mockReset().mockResolvedValue(undefined);
        vi.stubGlobal('navigator', {...window.navigator, onLine: true, userAgent: window.navigator.userAgent, clipboard: {writeText}});
    });
    afterEach(() => vi.unstubAllGlobals());

    test('is closed until somebody asks, and says so to a screen reader', () => {
        show();
        expect(screen.queryByText('TT-PERM-001')).not.toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Show details'})).toHaveAttribute('aria-expanded', 'false');

        open();
        expect(screen.getByText('TT-PERM-001')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Hide details'})).toHaveAttribute('aria-expanded', 'true');
    });

    test('copies exactly what it shows', async () => {
        const error = fail();
        show(error);
        open();
        await copy();

        expect(writeText).toHaveBeenCalledWith(printError(error));
        expect(writeText.mock.calls[0][0]).not.toMatch(/Ada|guestProfiles/);
        expect(screen.getByRole('button', {name: 'Copied'})).toBeInTheDocument();
    });

    test('does not claim to have copied when the browser refuses', async () => {
        writeText.mockRejectedValue(new DOMException('no', 'NotAllowedError'));
        show();
        open();
        await copy();

        expect(screen.getByRole('button', {name: 'Could not copy'})).toBeInTheDocument();
        expect(screen.queryByText('Copied')).not.toBeInTheDocument();
    });

    test('starts closed again for the next error', () => {
        const {rerender} = show();
        open();
        const next = fail();

        rerender(<ThemeProvider><ErrorDetails key={next.reference} error={next} /></ThemeProvider>);
        expect(screen.getByRole('button', {name: 'Show details'})).toBeInTheDocument();
    });
});
