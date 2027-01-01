import {fireEvent, render, screen} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import ConnectionNotice from '@modules/dashboard/components/ConnectionNotice';

const mocks = vi.hoisted(() => ({connection: 'ok', refetch: vi.fn()}));

vi.mock('@/hooks/useConnection', () => ({useConnection: () => mocks.connection}));
vi.mock('@/utils/react-query/staleReads', () => ({staleReads: {refetch: mocks.refetch}}));

describe('ConnectionNotice', () => {
    beforeEach(() => {
        mocks.connection = 'ok';
        mocks.refetch.mockReset();
    });

    test('says nothing while all is well', () => {
        render(<ConnectionNotice />);
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });

    test('warns while the device is offline, can be closed, and comes back with the next loss', () => {
        mocks.connection = 'offline';
        const {rerender} = render(<ConnectionNotice />);

        expect(screen.getByRole('status')).toHaveTextContent(/You are offline.*may be out of date/);
        fireEvent.click(screen.getByRole('button', {name: 'Close'}));
        expect(screen.queryByRole('status')).not.toBeInTheDocument();

        mocks.connection = 'ok';
        rerender(<ConnectionNotice />);
        mocks.connection = 'offline';
        rerender(<ConnectionNotice />);
        expect(screen.getByRole('status')).toBeInTheDocument();
    });

    test('offers to load again what could not be refreshed', () => {
        mocks.connection = 'stale';
        render(<ConnectionNotice />);

        fireEvent.click(screen.getByRole('button', {name: 'Retry'}));
        expect(mocks.refetch).toHaveBeenCalledOnce();
    });
});
