import {fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import OrganizationDeletionCard from '@modules/settings/components/OrganizationDeletionCard';
import {FirestoreServiceError} from '@/services/errors';
import {formatDateTime} from '@/utils/date-utils';
import {ThemeProvider} from '@utils/mui';

const mocks = vi.hoisted(() => ({
    request: {mutate: vi.fn(), reset: vi.fn(), isPending: false, error: null as Error | null},
    cancel: {mutate: vi.fn(), isPending: false, error: null as Error | null},
}));

vi.mock('@/hooks/organizations.hooks', () => ({useRequestDeletion: () => mocks.request, useCancelDeletion: () => mocks.cancel}));

const HOUR = 60 * 60 * 1000;
const organization = {id: 'org-1', name: 'Retro', pausedAt: null};
const card = (changes = {}) => <ThemeProvider><OrganizationDeletionCard organization={{...organization, ...changes}} /></ThemeProvider>;
const reason = () => screen.getByLabelText('Reason (optional)');

function ask(text: string) {
    fireEvent.change(reason(), {target: {value: text}});
    fireEvent.click(screen.getByRole('button', {name: 'Request deletion'}));

    return within(screen.getByRole('dialog', {name: 'Request the deletion of Retro?'}));
}

describe('OrganizationDeletionCard', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        Object.assign(mocks.request, {isPending: false, error: null});
        Object.assign(mocks.cancel, {isPending: false, error: null});
    });

    test.each([['  We close.  ', 'We close.'], ['   ', null]])('asks before it sends the request with the reason "%s"', (typed, sent) => {
        render(card());
        const question = ask(typed);

        expect(mocks.request.mutate).not.toHaveBeenCalled();
        fireEvent.click(question.getByRole('button', {name: 'Request deletion'}));
        expect(mocks.request.mutate).toHaveBeenCalledWith({organizationId: 'org-1', reason: sent}, expect.anything());
    });

    test('the question closes once the request is sent, and the next one begins empty', async () => {
        mocks.request.mutate.mockImplementation((_request: unknown, {onSuccess}: {onSuccess: () => void}) => onSuccess());
        render(card());
        fireEvent.click(ask('We close.').getByRole('button', {name: 'Request deletion'}));

        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(reason()).toHaveValue('');
    });

    test('cannot be cancelled during a pause, because the deletion may have begun', () => {
        render(card({pausedAt: new Date().toISOString(), deletionRequestedAt: new Date().toISOString()}));

        expect(screen.getByRole('alert')).toHaveTextContent('please write to us if you want to cancel');
        expect(screen.queryByRole('button', {name: 'Keep my organization'})).not.toBeInTheDocument();
    });

    test('a request that failed says so in the question, and keeps the reason', () => {
        const view = render(card());
        const question = ask('We close.');

        mocks.request.error = new FirestoreServiceError('unavailable', 'offline');
        view.rerender(card());
        expect(question.getByText('The deletion wasn’t requested')).toBeInTheDocument();
        fireEvent.click(question.getByRole('button', {name: 'Cancel'}));
        expect(mocks.request.reset).toHaveBeenCalled();
        expect(reason()).toHaveValue('We close.');
    });

    test('the question cannot be left while the request is on its way', () => {
        const view = render(card());
        const question = ask('');

        mocks.request.isPending = true;
        view.rerender(card());
        fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});
        expect(question.getByRole('button', {name: 'Sending...'})).toBeDisabled();
        expect(mocks.request.reset).not.toHaveBeenCalled();
    });

    test('says when it will be deleted, and takes the request back', () => {
        const asked = Date.now() - HOUR;
        const requested = {deletionRequestedAt: new Date(asked).toISOString(), deletionReason: 'We close.'};
        const view = render(card(requested));
        const [from, until] = [24, 48].map((hours) => formatDateTime(new Date(asked + hours * HOUR).toISOString()));

        expect(screen.getByRole('alert')).toHaveTextContent(`between ${from} and ${until}`);
        expect(screen.getByText('Your reason: We close.')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Request deletion'})).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', {name: 'Keep my organization'}));
        expect(mocks.cancel.mutate).toHaveBeenCalledWith({organizationId: 'org-1'});

        mocks.cancel.error = new FirestoreServiceError('unavailable', 'offline');
        view.rerender(card(requested));
        expect(screen.getByText('The request wasn’t cancelled')).toBeInTheDocument();
    });
});
