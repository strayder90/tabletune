import {describe, expect, test} from 'vitest';
import {render, screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';

import PageLoader from '@modules/app/components/PageLoader';

function openAt(path: string, isSignedIn?: boolean) {
    render(<MemoryRouter initialEntries={[path]}><PageLoader isSignedIn={isSignedIn} /></MemoryRouter>);
}

describe('PageLoader', () => {
    test.each([
        ['/dashboard', 'Overview'],
        ['/venues', 'Venues'],
    ])('somebody who is signed in sees the heading of %s while it loads', (path, heading) => {
        openAt(path, true);

        expect(screen.getByText(heading)).toBeInTheDocument();
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    test.each([
        // The login form follows.
        ['a browser without an earlier login', '/venues', undefined],
        ['a page without a heading of its own', '/analytics', true],
    ])('%s gets only the loader', (_, path, isSignedIn) => {
        openAt(path, isSignedIn);

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByText('Venues')).not.toBeInTheDocument();
        expect(screen.queryByText('Overview')).not.toBeInTheDocument();
    });
});
