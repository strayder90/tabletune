import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import SupportMessageDialog from '@modules/settings/components/SupportMessageDialog';
import {ThemeProvider} from '@utils/mui';

const known = vi.hoisted(() => ({login: null as {uid: string; email: string} | null, venueName: undefined as string | undefined, mutate: vi.fn()}));

vi.mock('@redux/hooks', () => ({useAppSelector: () => known.login}));
vi.mock('@/hooks/users.hooks', () => ({useUser: () => ({data: undefined})}));
vi.mock('@/hooks/useActiveVenue', () => ({useActiveVenue: () => ({name: known.venueName})}));
vi.mock('@/hooks/support.hooks', () => ({useSendSupportMessage: () => ({mutate: known.mutate, reset: vi.fn(), isPending: false, error: null})}));
vi.mock('@/services/supportMessages', () => ({SEND_REFUSED_CODE: 'support/refused'}));

const open = (page: string | null) => render(
    <ThemeProvider><SupportMessageDialog open page={page} period='monthly' onClose={vi.fn()} onSent={vi.fn()} /></ThemeProvider>
);

function send() {
    fireEvent.change(screen.getByRole('textbox', {name: 'What happened?'}), {target: {value: 'The floor is empty'}});
    fireEvent.change(screen.getByRole('textbox', {name: 'How can we reach you?'}), {target: {value: 'maria.k@example.com'}});
    fireEvent.click(screen.getByRole('button', {name: 'Send message'}));
}

beforeEach(() => {
    Object.assign(known, {login: null, venueName: undefined});
    known.mutate.mockReset();
});

describe('a message to support', () => {
    test('shows what goes along with it: who, where and the page it is about', async () => {
        Object.assign(known, {login: {uid: 'mia', email: 'mia@example.com'}, venueName: 'Retro Bar'});
        open('/operations/events');

        for (const detail of [/mia@example\.com/, /Retro Bar/, '/operations/events']) expect(screen.getByText(detail)).toBeInTheDocument();
        send();
        await waitFor(() => expect(known.mutate.mock.lastCall?.[0]).toMatchObject({venueName: 'Retro Bar', page: '/operations/events'}));
    });

    test('can be sent while neither the account nor the venue could be loaded, which may be the problem itself', async () => {
        open(null);
        expect(screen.queryByText('Page before')).not.toBeInTheDocument();
        send();

        await waitFor(() => expect(known.mutate.mock.lastCall?.[0]).toMatchObject({text: 'The floor is empty', venueName: null, page: null}));
    });
});
