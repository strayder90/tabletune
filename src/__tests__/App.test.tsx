import {QueryClient, QueryClientProvider, useQuery} from '@tanstack/react-query';
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {Provider} from 'react-redux';
import {MemoryRouter} from 'react-router-dom';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {FirestoreServiceError} from '@/services/errors';
import {login} from '@redux/authentication/AuthenticationSlice';
import {createAppStore} from '@redux/store';
import {ThemeProvider} from '@utils/mui';

import App from '../App';

const {getUser, update} = vi.hoisted(() => ({getUser: vi.fn(), update: {isReady: false, install: vi.fn()}}));

vi.mock('@/services/users', () => ({getUser}));
vi.mock('virtual:pwa-register/react', () => ({
    useRegisterSW: () => ({needRefresh: [update.isReady, vi.fn()], offlineReady: [false, vi.fn()], updateServiceWorker: update.install}),
}));

function RefusedPage() {
    const {isError} = useQuery({
        queryKey: ['floor of another customer'],
        queryFn: () => Promise.reject(new FirestoreServiceError('permission-denied', 'Missing or insufficient permissions.')),
    });

    return <p>{isError ? 'Nothing to show' : 'Loading'}</p>;
}

function BrokenPage(): never {
    throw new Error('Broken page');
}

vi.mock('@modules/routes', () => ({
    preloadOtherPages: vi.fn(),
    RoutesConfig: [
        {path: '/dashboard', Component: () => <p>Tonight</p>},
        {path: '/refused', Component: () => <RefusedPage />},
        {path: '/broken', Component: () => <BrokenPage />},
    ],
}));

function openAt(address: string) {
    const store = createAppStore();

    store.dispatch(login({uid: 'ada', email: 'ada@example.com', name: 'Ada'}));
    render(
        <Provider store={store}>
            <QueryClientProvider client={new QueryClient({defaultOptions: {queries: {retry: false}}})}>
                <ThemeProvider><MemoryRouter initialEntries={[address]}><App /></MemoryRouter></ThemeProvider>
            </QueryClientProvider>
        </Provider>
    );
}

beforeEach(() => {
    update.isReady = false;
    update.install.mockReset();
    getUser.mockReset().mockResolvedValue({id: 'ada', role: 'manager', status: 'active'});
});

describe('what the app adds to every page', () => {
    test('a page that is refused its data says so once, and leads back to the dashboard', async () => {
        openAt('/refused');
        const dialog = await screen.findByRole('alertdialog', {name: 'You don’t have access'});

        expect(dialog).toHaveTextContent('Your current permissions don’t allow this.');
        fireEvent.click(screen.getByRole('button', {name: 'Go to Dashboard'}));

        expect(await screen.findByText('Tonight')).toBeInTheDocument();
        await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    });

    test('a page that crashes still lets somebody install the update that may repair it', async () => {
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

        update.isReady = true;
        openAt('/broken');

        expect(await screen.findByText('This page stopped working')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', {name: 'Update Now'}));
        expect(update.install).toHaveBeenCalledOnce();
        expect(consoleError.mock.calls.flat().join(' ')).toContain('Broken page');
        consoleError.mockRestore();
    });
});
