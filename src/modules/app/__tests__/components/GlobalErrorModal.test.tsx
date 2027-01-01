import {beforeEach, describe, expect, test, vi} from 'vitest';
import {act, fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import type {QueryClient as QueryClientType} from '@tanstack/react-query';

import {ThemeProvider} from '@utils/mui';
import {userKeys} from '@/hooks/queryKeys';
import {FirestoreServiceError} from '@/services/errors';
import GlobalErrorModal from '@modules/app/components/GlobalErrorModal';

const mocks = vi.hoisted(() => ({getUser: vi.fn()}));

vi.mock('@/services/users', () => ({getUser: mocks.getUser}));
vi.mock('@redux/hooks', () => ({useAppSelector: () => ({uid: 'me'})}));

const PERMISSION_MESSAGE = 'You do not have permission to perform this action.';

function createClient(): QueryClientType {
    // retry:false — prevent backoff delays from slowing the error transitions.
    return new QueryClient({defaultOptions: {queries: {retry: false}}});
}

async function failQuery(client: QueryClientType, queryKey: string[], code: string): Promise<void> {
    await act(async () => {
        await client.fetchQuery({
            queryKey,
            queryFn: () => Promise.reject(new FirestoreServiceError(code, 'No permission.')),
        }).catch(() => undefined);
    });
}

function renderModal(client: QueryClientType) {
    return render(
        <ThemeProvider>
            <QueryClientProvider client={client}>
                <MemoryRouter initialEntries={['/events/foreign-1']}>
                    <GlobalErrorModal />
                    <Routes>
                        <Route path='/dashboard' element={<div>Dashboard page</div>} />
                        <Route path='*' element={null} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        </ThemeProvider>
    );
}

describe('GlobalErrorModal', () => {
    beforeEach(() => {
        mocks.getUser.mockResolvedValue({id: 'me', isActive: true});
    });

    test.each([
        ['is turned off', {id: 'me', isActive: false}],
        ['was deleted or never approved', null],
    ])('does not cover the page that tells somebody their account %s, nor stay for the next person', async (_reason, profile) => {
        const client = createClient();
        client.setQueryData(userKeys.detail('me'), profile);
        renderModal(client);

        await failQuery(client, ['venues', 'mine'], 'permission-denied');
        expect(screen.queryByText('Access denied')).not.toBeInTheDocument();

        act(() => { client.setQueryData(userKeys.detail('me'), {id: 'me', isActive: true}); });
        expect(screen.queryByText('Access denied')).not.toBeInTheDocument();
    });

    test('renders nothing when no permission error is active', () => {
        const client = createClient();
        renderModal(client);

        expect(screen.queryByText('Access denied')).not.toBeInTheDocument();
    });

    test('shows the access-denied dialog when a query fails with permission-denied', async () => {
        const client = createClient();
        renderModal(client);

        await failQuery(client, ['events', 'foreign-1'], 'permission-denied');

        expect(screen.getByText('Access denied')).toBeInTheDocument();
        expect(screen.getByText(PERMISSION_MESSAGE)).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /go to dashboard/i})).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /cancel/i})).not.toBeInTheDocument();
    });

    test('does not show the dialog for non-permission errors', async () => {
        const client = createClient();
        renderModal(client);

        await failQuery(client, ['events', 'missing'], 'firestore/not-found');

        expect(screen.queryByText('Access denied')).not.toBeInTheDocument();
    });

    test('Go to Dashboard navigates to /dashboard and closes the dialog', async () => {
        const client = createClient();
        renderModal(client);

        await failQuery(client, ['events', 'foreign-1'], 'permission-denied');

        fireEvent.click(screen.getByRole('button', {name: /go to dashboard/i}));

        expect(screen.getByText('Dashboard page')).toBeInTheDocument();
        expect(screen.queryByText('Access denied')).not.toBeInTheDocument();
    });

    test('backdrop click does not dismiss when no cancel action exists', async () => {
        const client = createClient();
        renderModal(client);

        await failQuery(client, ['events', 'foreign-1'], 'permission-denied');

        const backdrop = document.querySelector('.MuiBackdrop-root');
        expect(backdrop).toBeInTheDocument();
        fireEvent.click(backdrop!);

        expect(screen.getByText('Access denied')).toBeInTheDocument();
        expect(screen.queryByText('Dashboard page')).not.toBeInTheDocument();
    });

    test('Go to Dashboard allows a later permission error to surface again', async () => {
        const client = createClient();
        renderModal(client);

        await failQuery(client, ['events', 'foreign-1'], 'permission-denied');
        fireEvent.click(screen.getByRole('button', {name: /go to dashboard/i}));
        expect(screen.queryByText('Access denied')).not.toBeInTheDocument();

        await failQuery(client, ['events', 'foreign-2'], 'permission-denied');

        expect(screen.getByText('Access denied')).toBeInTheDocument();
    });
});