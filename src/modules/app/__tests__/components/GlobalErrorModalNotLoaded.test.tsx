import {MemoryRouter} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {render, screen} from '@testing-library/react';
import {expect, test, vi} from 'vitest';

import GlobalErrorModal from '@modules/app/components/GlobalErrorModal';
import {FirestoreServiceError} from '@/services/errors';
import {ThemeProvider} from '@utils/mui';

vi.mock('@/services/users', () => ({getUser: () => Promise.resolve({id: 'me', isActive: true})}));
vi.mock('@redux/hooks', () => ({useAppSelector: () => ({uid: 'me'})}));
vi.mock('@modules/app/components/ErrorDialog', () => { throw new Error('Failed to fetch dynamically imported module'); });

test('the page stays when the code of the window does not arrive', async () => {
    // React reports what a boundary catches.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const client = new QueryClient({defaultOptions: {queries: {retry: false}}});

    render(
        <ThemeProvider>
            <QueryClientProvider client={client}>
                <MemoryRouter><GlobalErrorModal /><p>The page</p></MemoryRouter>
            </QueryClientProvider>
        </ThemeProvider>
    );
    await client.fetchQuery({queryKey: ['events'], queryFn: () => Promise.reject(new FirestoreServiceError('permission-denied', 'no'))}).catch(() => undefined);

    expect(await screen.findByRole('button', {name: 'Reload'})).toBeInTheDocument();
    expect(screen.getByText('The page')).toBeInTheDocument();
    expect(screen.queryByText(/Failed to fetch/)).not.toBeInTheDocument();
});
