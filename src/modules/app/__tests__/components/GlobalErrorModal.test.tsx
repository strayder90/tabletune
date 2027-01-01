import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {act, fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import type {QueryClient as QueryClientType} from '@tanstack/react-query';

import {ThemeProvider} from '@utils/mui';
import {userKeys} from '@/hooks/queryKeys';
import {FirestoreServiceError} from '@/services/errors';
import ErrorState from '@modules/app/components/ErrorState';
import GlobalErrorModal from '@modules/app/components/GlobalErrorModal';
import {PAGE_FIRST_MS} from '@modules/app/hooks/usePermissionDeniedNotification';
import {toAppError} from '@utils/errors/appError';

const mocks = vi.hoisted(() => ({getUser: vi.fn()}));

vi.mock('@/services/users', () => ({getUser: mocks.getUser}));
vi.mock('@redux/hooks', () => ({useAppSelector: () => ({uid: 'me'})}));

const TITLE = 'You don’t have access';
const PERMISSION_MESSAGE = /Your current permissions don’t allow this/;
/** Shows an error itself, as most pages do. */
function PageWithError({error}: {error: FirestoreServiceError}) {
    return <ErrorState error={toAppError(error, 'load-events')} />;
}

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
    await act(async () => { await vi.advanceTimersByTimeAsync(PAGE_FIRST_MS); });
    // The window is a file of its own.
    await act(async () => { await vi.dynamicImportSettled(); });
}

/** Also waits until the window has faded away. */
async function goToDashboard(): Promise<void> {
    fireEvent.click(screen.getByRole('button', {name: /go to dashboard/i}));
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
}

function renderModal(client: QueryClientType, page: ReactNode = null) {
    return render(
        <ThemeProvider>
            <QueryClientProvider client={client}>
                <MemoryRouter initialEntries={['/events/foreign-1']}>
                    <GlobalErrorModal />
                    {page}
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
        vi.useFakeTimers();
        mocks.getUser.mockResolvedValue({id: 'me', isActive: true});
    });
    afterEach(() => { vi.useRealTimers(); });

    test.each([
        ['is turned off', {id: 'me', isActive: false}],
        ['was deleted or never approved', null],
    ])('does not cover the page that tells somebody their account %s, nor stay for the next person', async (_reason, profile) => {
        const client = createClient();
        client.setQueryData(userKeys.detail('me'), profile);
        renderModal(client);

        await failQuery(client, ['venues', 'mine'], 'permission-denied');
        expect(screen.queryByText(TITLE)).not.toBeInTheDocument();

        act(() => { client.setQueryData(userKeys.detail('me'), {id: 'me', isActive: true}); });
        expect(screen.queryByText(TITLE)).not.toBeInTheDocument();
    });

    test('renders nothing when no permission error is active', () => {
        const client = createClient();
        renderModal(client);

        expect(screen.queryByText(TITLE)).not.toBeInTheDocument();
    });

    test('shows the access-denied dialog when a query fails with permission-denied', async () => {
        const client = createClient();
        renderModal(client);

        await failQuery(client, ['events', 'foreign-1'], 'permission-denied');

        expect(screen.getByText(TITLE)).toBeInTheDocument();
        expect(screen.getByText(PERMISSION_MESSAGE)).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /go to dashboard/i})).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /cancel/i})).not.toBeInTheDocument();
    });

    test('does not show the dialog for non-permission errors', async () => {
        const client = createClient();
        renderModal(client);

        await failQuery(client, ['events', 'missing'], 'firestore/not-found');

        expect(screen.queryByText(TITLE)).not.toBeInTheDocument();
    });

    test('Go to Dashboard navigates to /dashboard and closes the dialog', async () => {
        const client = createClient();
        renderModal(client);

        await failQuery(client, ['events', 'foreign-1'], 'permission-denied');

        await goToDashboard();

        expect(screen.getByText('Dashboard page')).toBeInTheDocument();
        expect(screen.queryByText(TITLE)).not.toBeInTheDocument();
    });

    test('backdrop click does not dismiss when no cancel action exists', async () => {
        const client = createClient();
        renderModal(client);

        await failQuery(client, ['events', 'foreign-1'], 'permission-denied');

        const backdrop = document.querySelector('.MuiBackdrop-root');
        expect(backdrop).toBeInTheDocument();
        fireEvent.click(backdrop!);

        expect(screen.getByText(TITLE)).toBeInTheDocument();
        expect(screen.queryByText('Dashboard page')).not.toBeInTheDocument();
    });

    test('Go to Dashboard allows a later permission error to surface again', async () => {
        const client = createClient();
        renderModal(client);

        await failQuery(client, ['events', 'foreign-1'], 'permission-denied');
        await goToDashboard();
        expect(screen.queryByText(TITLE)).not.toBeInTheDocument();

        await failQuery(client, ['events', 'foreign-2'], 'permission-denied');

        expect(screen.getByText(TITLE)).toBeInTheDocument();
    });

    test('several refusals at once open one window', async () => {
        const client = createClient();
        renderModal(client);

        await act(async () => {
            await Promise.all(['a', 'b', 'c', 'd', 'e'].map((id) => client.fetchQuery({
                queryKey: ['events', id], queryFn: () => Promise.reject(new FirestoreServiceError('permission-denied', id)),
            }).catch(() => undefined)));
            await vi.advanceTimersByTimeAsync(PAGE_FIRST_MS);
        });
        expect(screen.getAllByRole('alertdialog')).toHaveLength(1);

        await goToDashboard();
        expect(screen.queryByText(TITLE)).not.toBeInTheDocument();
    });

    test.each([['first', 0], ['last', 2]])('stays away when the page shows only the %s of several refusals', async (_place, place) => {
        const client = createClient();
        const refusals = ['reservations', 'tables', 'events'].map((name) => new FirestoreServiceError('permission-denied', name));

        renderModal(client, <PageWithError error={refusals[place]!} />);

        // One after the other, with more than the wait between them.
        for (const refusal of refusals) {
            await act(async () => {
                await client.fetchQuery({queryKey: [refusal.message], queryFn: () => Promise.reject(refusal)}).catch(() => undefined);
                await vi.advanceTimersByTimeAsync(2 * PAGE_FIRST_MS);
            });
        }

        await act(async () => { await vi.dynamicImportSettled(); });
        expect(screen.getAllByText(TITLE)).toHaveLength(1);
        expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    });

    test('stays away when the page shows the same refusal, also after that page has gone', async () => {
        const client = createClient();
        const refusal = new FirestoreServiceError('permission-denied', 'x');
        const view = renderModal(client, <PageWithError error={refusal} />);

        await act(async () => {
            await client.fetchQuery({queryKey: ['events', 'x'], queryFn: () => Promise.reject(refusal)}).catch(() => undefined);
            await vi.advanceTimersByTimeAsync(PAGE_FIRST_MS);
        });
        expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();

        view.unmount();
        renderModal(client);
        expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    });
});
