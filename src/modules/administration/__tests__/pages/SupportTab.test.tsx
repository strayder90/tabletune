import {fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {makeOrganization, makeSupportMessage} from '@modules/administration/__tests__/fixtures';
import AdministrationPage from '@modules/administration/pages/AdministrationPage';
import {FirestoreServiceError} from '@/services/errors';
import type {SupportTopic} from '@/types/firestore';
import {ThemeProvider} from '@utils/mui';

const mocks = vi.hoisted(() => ({
    messages: vi.fn(), message: vi.fn(), counts: vi.fn(), refetch: vi.fn(), change: {mutate: vi.fn(), reset: vi.fn(), isPending: false, error: null as Error | null},
}));

vi.mock('@redux/hooks', () => ({useAppSelector: () => ({uid: 'admin-1'})}));
vi.mock('@modules/dashboard/hooks/useDrawer', () => ({useDrawer: () => ({toggleDrawer: vi.fn()})}));
vi.mock('@/hooks/support.hooks', () => ({
    useSupportMessages: mocks.messages, useSupportMessage: mocks.message, useNewSupportCounts: mocks.counts, useChangeSupportMessage: () => mocks.change,
}));
vi.mock('@/hooks/administration.hooks', () => {
    const mutation = () => ({mutate: vi.fn(), reset: vi.fn(), isPending: false, error: null});

    return {
        usePendingRequests: () => ({data: []}), useOrganizations: () => ({data: [makeOrganization('Retro')]}), useOwners: () => ({data: []}),
        useApproveRequest: mutation, useDeclineRequest: mutation, useChangeCustomer: mutation,
    };
});

function open(path = 'support') {
    render(
        <ThemeProvider>
            <MemoryRouter initialEntries={[`/administration/${path}`]}>
                <Routes>
                    <Route path='/administration/customers' element={<AdministrationPage tab='customers' />} />
                    <Route path='/administration/support' element={<AdministrationPage tab='support' />} />
                    <Route path='/administration/support/:messageId/details' element={<AdministrationPage tab='support' />} />
                </Routes>
            </MemoryRouter>
        </ThemeProvider>
    );
}

const openMessage = (text: string) => {
    fireEvent.click(screen.getByRole('button', {name: new RegExp(text)}));

    return within(screen.getByRole('dialog', {name: /Mia Member/}));
};
const finish = () => mocks.change.mutate.mockImplementation((_change: unknown, options: {onSuccess: () => void}) => options.onSuccess());

describe('Support tab', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        mocks.change.error = null;
        mocks.message.mockReturnValue({data: undefined});
        mocks.counts.mockReturnValue({data: undefined});
        mocks.messages.mockReturnValue({refetch: mocks.refetch, data: [
            makeSupportMessage('m1', {text: 'The floor is empty', organizationId: 'Retro'}),
            makeSupportMessage('m2', {text: 'Already answered', status: 'done'}),
        ]});
    });

    test('separates the messages by topic, and shows on each tab how many are new', () => {
        mocks.counts.mockReturnValue({data: {problem: 1, question: 0, idea: 120}});
        mocks.messages.mockImplementation((topic: SupportTopic) => ({
            data: topic === 'question' ? [] : [makeSupportMessage(topic, {topic, text: `Text of a ${topic}`})],
        }));
        open();
        const topics = within(screen.getByRole('group', {name: 'Topics'}));

        expect(within(screen.getByRole('button', {name: /^Support/})).getByLabelText('121 open')).toHaveTextContent('99+');
        expect(within(topics.getByRole('button', {name: /^Problem/})).getByLabelText('1 open')).toBeInTheDocument();
        expect(within(topics.getByRole('button', {name: /^Idea/})).getByLabelText('120 open')).toBeInTheDocument();
        expect(within(topics.getByRole('button', {name: /^Question/})).queryByLabelText(/open/)).not.toBeInTheDocument();
        expect(screen.getByText('Text of a problem')).toBeInTheDocument();

        fireEvent.click(topics.getByRole('button', {name: /^Idea/}));
        expect(screen.getByText('Text of a idea')).toBeInTheDocument();
        expect(screen.queryByText('Text of a problem')).not.toBeInTheDocument();

        fireEvent.click(topics.getByRole('button', {name: /^Question/}));
        expect(screen.getByText('No messages yet')).toBeInTheDocument();
    });

    test('reads the messages in steps, and starts from the first step again under another topic', () => {
        mocks.messages.mockImplementation((_topic: SupportTopic, count: number) => ({
            data: Array.from({length: Math.min(count, 30)}, (_, index) => makeSupportMessage(`Message ${index + 1}`)),
        }));
        open();
        expect(screen.getAllByRole('button', {name: /^Message/})).toHaveLength(20);

        fireEvent.click(screen.getByRole('button', {name: 'Load more'}));
        expect(screen.getAllByRole('button', {name: /^Message/})).toHaveLength(30);
        expect(screen.queryByRole('button', {name: 'Load more'})).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: /^Idea/}));
        expect(screen.getAllByRole('button', {name: /^Message/})).toHaveLength(20);
    });

    test('opens a message from its address, also when it is not in the list', () => {
        mocks.message.mockImplementation((id?: string) => ({data: id ? makeSupportMessage(id, {senderName: 'Ivo Idea', topic: 'idea'}) : undefined}));
        open('support/far-away/details');
        expect(screen.getByRole('dialog', {name: /Ivo Idea/})).toBeInTheDocument();
    });

    test('shows who wrote it, and answers at the address they gave', () => {
        open();
        const details = openMessage('The floor is empty');

        expect(details.getByText('mia@retro.org')).toBeInTheDocument();
        expect(details.getByText('Retro')).toBeInTheDocument();
        expect(details.getByRole('link', {name: 'Answer'})).toHaveAttribute('href', expect.stringContaining('mailto:mia.private@example.com?'));
    });

    test.each([
        ['The floor is empty', 'Mark as done', {messageId: 'm1', change: 'done'}, 'The message is marked as done.'],
        ['Already answered', 'Open again', {messageId: 'm2', change: 'new'}, 'The message is open again.'],
    ])('"%s": %s', async (text, button, change, notice) => {
        finish();
        open();
        fireEvent.click(openMessage(text).getByRole('button', {name: button}));

        expect(mocks.change.mutate).toHaveBeenCalledExactlyOnceWith(change, expect.anything());
        expect(await screen.findByText(notice)).toBeInTheDocument();
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });

    test('deletes a message only after asking once more', async () => {
        finish();
        open();
        fireEvent.click(openMessage('The floor is empty').getByRole('button', {name: 'Delete'}));
        const question = within(await screen.findByRole('dialog', {name: /Delete this message/}));

        expect(mocks.change.mutate).not.toHaveBeenCalled();
        fireEvent.click(question.getByRole('button', {name: 'Delete'}));

        expect(mocks.change.mutate).toHaveBeenCalledExactlyOnceWith({messageId: 'm1', change: 'delete'}, expect.anything());
        expect(await screen.findByText('The message is deleted.')).toBeInTheDocument();
    });

    test('keeps the message open with the reason when a change fails', () => {
        mocks.change.error = new FirestoreServiceError('unavailable', 'offline');
        open();
        const details = openMessage('The floor is empty');

        fireEvent.click(details.getByRole('button', {name: 'Mark as done'}));
        expect(details.getByRole('alert')).toHaveTextContent('The database did not answer');
        expect(screen.queryByText('The message is marked as done.')).not.toBeInTheDocument();
    });

    test('says that waiting helps while the database builds the index of the list', () => {
        mocks.messages.mockReturnValue({data: undefined, error: new FirestoreServiceError('failed-precondition', 'The query requires an index.')});
        open();
        expect(screen.getByText(/still building the index/)).toBeInTheDocument();
    });

    // The rules are published by hand on staging, so for a while the messages alone can be refused.
    test('offers another try when the messages can not be read, while the customers still open', () => {
        mocks.messages.mockReturnValue({data: undefined, error: new FirestoreServiceError('permission-denied', 'no'), refetch: mocks.refetch});
        open();
        fireEvent.click(screen.getByRole('button', {name: /try again|retry/i}));
        expect(mocks.refetch).toHaveBeenCalledOnce();

        fireEvent.click(screen.getByRole('button', {name: 'Customers'}));
        expect(screen.getAllByText('Retro').length).toBeGreaterThan(0);
    });
});
