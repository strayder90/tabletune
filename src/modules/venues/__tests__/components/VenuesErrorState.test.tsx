import {fireEvent, render, screen} from '@testing-library/react';
import {expect, test, vi} from 'vitest';

import {FirestoreServiceError} from '@/services/errors';
import VenuesErrorState from '@modules/venues/components/VenuesErrorState';

const error = new FirestoreServiceError('unavailable', 'Failed to get venues: organizations/org-1');

test('says that the venues could not be loaded, without the words of the database, and tries again', () => {
    const onRetry = vi.fn();
    render(<VenuesErrorState error={error} onRetry={onRetry} />);

    expect(screen.getByText('Unable to load the venues')).toBeInTheDocument();
    expect(screen.queryByText(/org-1/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', {name: 'Go Back'})).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name: 'Retry'}));
    expect(onRetry).toHaveBeenCalledOnce();
});

test('leads back where there is somewhere to go', () => {
    const onBack = vi.fn();
    render(<VenuesErrorState error={error} onRetry={vi.fn()} onBack={onBack} />);

    fireEvent.click(screen.getByRole('button', {name: 'Go Back'}));
    expect(onBack).toHaveBeenCalledOnce();
});
