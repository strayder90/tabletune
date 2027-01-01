import {fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import type {InitialEntry} from 'react-router-dom';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import SupportPage from '@modules/settings/pages/SupportPage';
import {FirestoreServiceError} from '@/services/errors';
import {ThemeProvider} from '@utils/mui';

const mocks = vi.hoisted(() => ({
    login: {uid: 'mia', email: 'mia@example.com'}, send: {mutate: vi.fn(), reset: vi.fn(), isPending: false, error: null as Error | null},
}));

vi.mock('@redux/hooks', () => ({useAppSelector: () => mocks.login}));
vi.mock('@modules/settings/components/SettingsPageLayout', () => ({default: ({children}: {children: React.ReactNode}) => children}));
vi.mock('@/services/supportMessages', () => ({SEND_REFUSED_CODE: 'support/refused'}));
vi.mock('@/hooks/support.hooks', () => ({useSendSupportMessage: () => mocks.send}));
vi.mock('@/hooks/useActiveVenue', () => ({useActiveVenue: () => ({name: 'Retro Bar'})}));
vi.mock('@/hooks/users.hooks', () => ({useUser: () => ({data: {role: 'hostess'}})}));

const open = () => {
    renderAt('/support');
    fireEvent.click(screen.getByRole('link', {name: 'Send a message'}));
};

function renderAt(entry: InitialEntry) {
    render(
        <ThemeProvider>
            <MemoryRouter initialEntries={[entry]}>
                <Routes>
                    <Route path='/support' element={<SupportPage />} />
                    <Route path='/support/message' element={<SupportPage />} />
                </Routes>
            </MemoryRouter>
        </ThemeProvider>
    );
}

const form = () => within(screen.getByRole('dialog', {name: /Send a message/}));
const write = (name: string, value: string) => fireEvent.change(form().getByRole('textbox', {name}), {target: {value}});
const submit = () => fireEvent.click(form().getByRole('button', {name: 'Send message'}));

describe('SupportPage', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        mocks.send.error = null;
        mocks.send.isPending = false;
    });

    test('sends the message with what helps to find the problem, and says so', async () => {
        mocks.send.mutate.mockImplementation((_message: unknown, options: {onSuccess: () => void}) => options.onSuccess());
        open();
        fireEvent.click(form().getByRole('radio', {name: 'Idea'}));
        write('What is your idea?', ' A sound for new reservations ');
        write('How can we reach you?', 'maria.k@example.com');
        submit();

        expect(await screen.findByText('Your message was sent. We will get back to you.')).toBeInTheDocument();
        expect(mocks.send.mutate).toHaveBeenCalledExactlyOnceWith({
            topic: 'idea', text: 'A sound for new reservations', contact: 'maria.k@example.com', venueName: 'Retro Bar', page: null,
            device: expect.any(String), appVersion: null,
        }, expect.anything());
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

        fireEvent.click(screen.getByRole('link', {name: 'Send a message'}));
        expect(form().getByRole('textbox', {name: 'What happened?'})).toHaveValue('');
    });

    test('begins with the plan that somebody chose on the Pricing page', () => {
        renderAt({pathname: '/support/message', state: {plan: 'pro', period: 'annual'}});

        expect(form().getByRole('radio', {name: 'Question'})).toBeChecked();
        expect(form().getByRole('textbox', {name: 'What would you like to know?'})).toHaveValue('We would like the Pro plan (€1,499 per year).');
    });

    test('sends nothing before there is a message and a way to answer it', async () => {
        open();
        // Not even the own login is filled in: people choose where the answer goes.
        expect(form().getByRole('textbox', {name: 'How can we reach you?'})).toHaveValue('');
        submit();

        expect(await form().findByText('Write your message first')).toBeInTheDocument();
        expect(form().getByText('Enter an email address')).toBeInTheDocument();
        expect(mocks.send.mutate).not.toHaveBeenCalled();
    });

    test('offers another way to reach us when a message is refused, because waiting may not help', () => {
        mocks.send.error = new FirestoreServiceError('support/refused', 'no');
        open();
        expect(form().getByRole('alert')).toHaveTextContent(/one message every 5 minutes.*write to tabletuneio\.customercare@outlook\.com/);
    });

    test('keeps the text when sending fails, and after Cancel', async () => {
        mocks.send.error = new FirestoreServiceError('unavailable', 'offline');
        open();
        write('What happened?', 'The floor is empty');
        write('How can we reach you?', 'maria.k@example.com');
        submit();

        await waitFor(() => expect(mocks.send.mutate).toHaveBeenCalled());
        expect(form().getByRole('alert')).toHaveTextContent('The database did not answer');
        expect(form().getByRole('textbox', {name: 'What happened?'})).toHaveValue('The floor is empty');

        fireEvent.click(form().getByRole('button', {name: 'Cancel'}));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        fireEvent.click(screen.getByRole('link', {name: 'Send a message'}));
        expect(form().getByRole('textbox', {name: 'What happened?'})).toHaveValue('The floor is empty');
    });

    test('cannot be closed or sent twice while the message is on its way', () => {
        mocks.send.isPending = true;
        open();
        fireEvent.click(form().getByRole('button', {name: 'Cancel'}));
        fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});

        expect(screen.getByRole('dialog', {name: /Send a message/})).toBeInTheDocument();
        expect(form().getByRole('button', {name: /Sending/})).toBeDisabled();
        expect(mocks.send.reset).not.toHaveBeenCalled();
    });

    test('the note that a message was sent can be put away', async () => {
        mocks.send.mutate.mockImplementation((_message: unknown, options: {onSuccess: () => void}) => options.onSuccess());
        open();
        write('What happened?', 'The floor is empty');
        write('How can we reach you?', 'maria.k@example.com');
        submit();
        await screen.findByText('Your message was sent. We will get back to you.');

        fireEvent.click(within(screen.getByText('Your message was sent. We will get back to you.').closest('[role="alert"], [role="status"]') as HTMLElement).getByRole('button', {name: /close/i, hidden: true}));
        await waitFor(() => expect(screen.queryByText('Your message was sent. We will get back to you.')).not.toBeInTheDocument());
    });
});
