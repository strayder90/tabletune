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
    const accounts = {owners: [], payments: [], paymentsFailed: false};

    return {
        usePendingRequests: () => ({data: []}), useOrganizations: () => ({data: [makeOrganization('Retro')]}), useOwners: () => ({data: []}),
        useCustomerAccounts: () => accounts, useAllPayments: () => ({data: []}), usePaymentSummary: () => ({data: null}),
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

    test('shows all messages, and with a click on a card only those of its topic', () => {
        const all = (['problem', 'idea'] as const).map((topic) => makeSupportMessage(topic, {topic, text: `Text of a ${topic}`}));

        mocks.counts.mockReturnValue({data: {problem: 1, question: 0, idea: 120}});
        mocks.messages.mockImplementation((topic: SupportTopic | null) => ({data: all.filter((message) => !topic || message.topic === topic)}));
        open();
        const topics = within(screen.getByRole('group', {name: 'Topics'}));
        const idea = topics.getByRole('button', {name: /^Idea/});

        expect(within(screen.getByRole('button', {name: /^Support/})).getByLabelText('121 open')).toHaveTextContent('99+');
        expect(idea).toHaveTextContent('120');
        expect(screen.getByText('Text of a problem')).toBeInTheDocument();
        expect(screen.getByText('Text of a idea')).toBeInTheDocument();

        fireEvent.click(idea);
        expect(idea).toHaveAttribute('aria-pressed', 'true');
        expect(screen.queryByText('Text of a problem')).not.toBeInTheDocument();

        fireEvent.click(topics.getByRole('button', {name: /^Question/}));
        expect(screen.getByText('No messages yet')).toBeInTheDocument();

        fireEvent.click(topics.getByRole('button', {name: /^Question/}));
        expect(screen.getByText('Text of a problem')).toBeInTheDocument();
    });

    describe('with more messages than fit on the page', () => {
        const search = (value: string) => fireEvent.change(screen.getByPlaceholderText('Search for messages or people'), {target: {value}});
        const shown = () => screen.queryAllByRole('button', {name: /^Message/});

        beforeEach(() => {
            mocks.messages.mockImplementation((_topic: SupportTopic | null, count: number) => ({
                data: Array.from({length: Math.min(count, 30)}, (_, index) => makeSupportMessage(`Message ${index + 1}`)),
            }));
        });

        test('reads them in steps, and starts from the first step again under another topic', () => {
            open();
            expect(shown()).toHaveLength(20);

            fireEvent.click(screen.getByRole('button', {name: 'Load more'}));
            expect(shown()).toHaveLength(30);
            expect(screen.queryByRole('button', {name: 'Load more'})).not.toBeInTheDocument();

            fireEvent.click(screen.getByRole('button', {name: /^Idea/}));
            expect(shown()).toHaveLength(20);
        });

        test('a search also finds one that is not on the page yet', () => {
            open();
            expect(screen.queryByText('Message 29')).not.toBeInTheDocument();
            search('message 29');
            expect(shown()).toHaveLength(1);
            expect(screen.getByText('Message 29')).toBeInTheDocument();

            search('nothing like this');
            expect(screen.getByText('No messages found')).toBeInTheDocument();
            search('');
            expect(shown()).toHaveLength(20);
        });

        test('says nothing about the result of a search while the messages are still read', () => {
            mocks.messages.mockImplementation((_topic: SupportTopic | null, count: number) => ({
                data: [makeSupportMessage('Message 1')], isPlaceholderData: count > 21,
            }));
            open();
            search('further down');
            expect(screen.queryByText('No messages found')).not.toBeInTheDocument();
        });

        test('says where a search ends when there are more messages than it looks through', () => {
            mocks.messages.mockImplementation((_topic: SupportTopic | null, count: number) => ({
                data: Array.from({length: count}, (_, index) => makeSupportMessage(`Message ${index + 1}`)),
            }));
            open();
            expect(screen.queryByText(/looks through/)).not.toBeInTheDocument();
            search('message 7');
            expect(screen.getByText(/looks through 500 messages/)).toBeInTheDocument();
        });
    });

    test('opens a message from its address, also when it is not in the list', () => {
        mocks.message.mockImplementation((id?: string) => ({data: id ? makeSupportMessage(id, {senderName: 'Ivo Idea', topic: 'idea'}) : undefined}));
        open('support/far-away/details');
        expect(screen.getByRole('dialog', {name: /Ivo Idea/})).toBeInTheDocument();
    });

    test('shows who wrote it, and answers at the address they gave', () => {
        open();
        const details = openMessage('The floor is empty');

        expect(details.getByText('mia@example.com')).toBeInTheDocument();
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
        expect(details.getByRole('alert')).toHaveTextContent('The change wasn’t saved');
        expect(screen.queryByText('The message is marked as done.')).not.toBeInTheDocument();
    });

    test('says that waiting helps while the database builds the index of the list', () => {
        mocks.messages.mockReturnValue({data: undefined, error: new FirestoreServiceError('missing-index', 'x')});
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

    test('a message stays when deleting it is called off', async () => {
        open();
        fireEvent.click(openMessage('The floor is empty').getByRole('button', {name: 'Delete'}));
        fireEvent.click(within(await screen.findByRole('dialog', {name: /Delete this message/})).getByRole('button', {name: 'Cancel'}));

        await waitFor(() => expect(screen.queryByRole('dialog', {name: /Delete this message/})).not.toBeInTheDocument());
        expect(mocks.change.mutate).not.toHaveBeenCalled();
        expect(screen.getByRole('dialog', {name: /Mia Member/})).toBeInTheDocument();
    });

    test('opens a message from its card on a phone, where the topic and the venue are on the card', () => {
        const {matchMedia} = window;
        const phone = vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({...matchMedia(query), matches: query.includes('max-width')}));

        open();
        const card = within(screen.getByRole('button', {name: /The floor is empty/}));

        expect(card.getByText('Retro Bar')).toBeInTheDocument();
        expect(openMessage('The floor is empty').getByText('The floor is empty')).toBeInTheDocument();
        phone.mockRestore();
    });
});
