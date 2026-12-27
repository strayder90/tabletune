import {fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {ThemeProvider} from '@utils/mui';
import BillingPage from '@modules/settings/pages/BillingPage';

const mocks = vi.hoisted(() => ({useOrganization: vi.fn(), refetch: vi.fn()}));

vi.mock('@redux/hooks', () => ({useAppSelector: () => ({uid: 'owner-1'})}));
vi.mock('@/hooks/users.hooks', () => ({
    useUser: () => ({data: {organizationId: 'org-1'}, isLoading: false, isError: false, refetch: vi.fn()}),
    useUsersByOrganization: () => ({data: [{id: 'a'}, {id: 'b'}, {id: 'c'}]}),
}));
vi.mock('@/hooks/organizations.hooks', () => ({useOrganization: mocks.useOrganization}));
vi.mock('@/hooks/useActiveVenue', () => ({
    useActiveVenue: () => ({venues: [{id: 'v1', organizationId: 'org-1'}, {id: 'v2', organizationId: 'org-1'}], venuesResolved: true}),
}));
vi.mock('@/hooks/floorMaps.hooks', () => ({useFloorMapCount: () => 1}));
vi.mock('@modules/dashboard/hooks/useDrawer', () => ({useDrawer: () => ({isDrawerOpen: false, toggleDrawer: vi.fn()})}));
vi.mock('@modules/dashboard/hooks/useMobileNavHandler', () => ({useMobileNavHandler: () => vi.fn()}));
vi.mock('@modules/dashboard/components/MobileBottomNav', () => ({default: () => null}));

const renderPage = () => render(<ThemeProvider><MemoryRouter><BillingPage /></MemoryRouter></ThemeProvider>);

describe('BillingPage', () => {
    beforeEach(() => {
        mocks.useOrganization.mockReturnValue({data: null, isLoading: false, isError: false, refetch: mocks.refetch});
    });

    test('starts with Basic, warns when it is too small, and follows the chosen plan', () => {
        renderPage();
        expect(screen.getByText('Basic · €49 per month')).toBeInTheDocument();
        expect(screen.getByText(/already use more than Basic includes: 2 venues \(1 included\)/)).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: 'Choose Pro'}));

        expect(screen.getByText('Pro · €139 per month')).toBeInTheDocument();
        expect(screen.queryByText(/already use more/)).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: 'Choose Enterprise'}));
        expect(screen.getByText('Enterprise · €199 per month')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Enterprise selected', pressed: true})).toBeInTheDocument();
    });

    test('says that nothing is charged while PayPal is not connected, and offers an email', () => {
        renderPage();
        fireEvent.click(screen.getByRole('button', {name: 'Subscribe with PayPal'}));

        expect(screen.getByText(/nothing was charged/)).toBeInTheDocument();
        expect(screen.getByRole('link', {name: 'Write to us'})).toHaveAttribute('href', expect.stringContaining('mailto:'));
    });

    test('shows when the trial ends', () => {
        const trialStartedAt = new Date(Date.now() - 25.5 * 24 * 60 * 60 * 1000).toISOString();
        mocks.useOrganization.mockReturnValue({data: {status: 'trial', trialStartedAt, trialDays: 30, createdAt: trialStartedAt}, isLoading: false, isError: false});
        renderPage();

        expect(screen.getByText(/5 days left/)).toBeInTheDocument();
    });

    test('offers a retry when the billing data cannot be read', () => {
        mocks.useOrganization.mockReturnValue({data: undefined, isLoading: false, isError: true, refetch: mocks.refetch});
        renderPage();
        fireEvent.click(screen.getByRole('button', {name: /try again|retry/i}));

        expect(mocks.refetch).toHaveBeenCalled();
        expect(screen.queryByText('Payment')).not.toBeInTheDocument();
    });
});
