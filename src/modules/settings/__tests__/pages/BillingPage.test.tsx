import {fireEvent, render, screen, within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {ThemeProvider} from '@utils/mui';
import BillingPage from '@modules/settings/pages/BillingPage';
import type {Organization} from '@/types/firestore';

const mocks = vi.hoisted(() => ({useOrganization: vi.fn(), useOwnedOrganization: vi.fn(), requestPlan: vi.fn(), refetch: vi.fn()}));

vi.mock('@redux/hooks', () => ({useAppSelector: () => ({uid: 'owner-1'})}));
vi.mock('@/hooks/users.hooks', () => ({
    useUser: () => ({data: {organizationId: 'org-1'}, isLoading: false, isError: false, refetch: vi.fn()}),
    useUsersByOrganization: () => ({data: [{id: 'a'}, {id: 'b'}, {id: 'c'}]}),
}));
vi.mock('@/hooks/organizations.hooks', () => ({
    useOrganization: mocks.useOrganization,
    useOwnedOrganization: mocks.useOwnedOrganization,
    useRequestPlan: () => ({mutate: mocks.requestPlan, isPending: false, error: null, reset: vi.fn()}),
}));
vi.mock('@/hooks/useActiveVenue', () => ({
    useActiveVenue: () => ({venues: [{id: 'v1', organizationId: 'org-1'}, {id: 'v2', organizationId: 'org-1'}], venuesResolved: true}),
}));
vi.mock('@/hooks/floorMaps.hooks', () => ({useFloorMapCount: () => 1}));
vi.mock('@modules/dashboard/hooks/useDrawer', () => ({useDrawer: () => ({isDrawerOpen: false, toggleDrawer: vi.fn()})}));
vi.mock('@modules/dashboard/hooks/useMobileNavHandler', () => ({useMobileNavHandler: () => vi.fn()}));
vi.mock('@modules/dashboard/components/MobileBottomNav', () => ({default: () => null}));

const renderPage = () => render(<ThemeProvider><MemoryRouter><BillingPage /></MemoryRouter></ThemeProvider>);

/** Puts the organization of the main owner, or of a second one, in this state. */
function given(changes: Partial<Organization>, {isMainOwner = true} = {}) {
    const organization = {id: 'org-1', status: 'trial', trialDays: 30, trialStartedAt: new Date().toISOString(), createdAt: new Date().toISOString(),
        pausedAt: null, plan: null, requestedPlan: null, planRequestedAt: null, ...changes};

    mocks.useOrganization.mockReturnValue({data: organization, isLoading: false, isError: false, refetch: mocks.refetch});
    mocks.useOwnedOrganization.mockReturnValue(isMainOwner ? organization : undefined);
}

describe('BillingPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.useOwnedOrganization.mockReturnValue(undefined);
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

    test('sends the request for the chosen plan only after the owner has confirmed it', () => {
        given({});
        renderPage();
        fireEvent.click(screen.getByRole('button', {name: 'Choose Pro'}));
        fireEvent.click(screen.getByRole('button', {name: 'Request Pro'}));
        const dialog = screen.getByRole('dialog');

        expect(within(dialog).getByText('Pro · €139 per month')).toBeInTheDocument();
        expect(within(dialog).getByText(/Nothing is charged now/)).toBeInTheDocument();
        expect(mocks.requestPlan).not.toHaveBeenCalled();

        fireEvent.click(within(dialog).getByRole('button', {name: 'Send request'}));
        expect(mocks.requestPlan).toHaveBeenCalledWith({organizationId: 'org-1', plan: 'pro'}, expect.anything());
    });

    test('shows a request that waits, and lets the owner change it', () => {
        given({requestedPlan: 'pro', planRequestedAt: new Date().toISOString()});
        renderPage();

        expect(screen.getByText('We have your request for Pro')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Request Pro'})).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: 'Choose Basic'}));
        expect(screen.getByRole('button', {name: 'Request Basic'})).toBeInTheDocument();
    });

    test('does not offer the plan that is already on', () => {
        given({status: 'active', plan: 'enterprise'});
        renderPage();

        expect(screen.getByText('Your plan')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Request Enterprise'})).not.toBeInTheDocument();
    });

    // The rules accept a request only from the main owner.
    test('tells a second owner who can request a plan', () => {
        given({}, {isMainOwner: false});
        renderPage();

        expect(screen.getByText(/Only the owner who registered/)).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /^Request/})).not.toBeInTheDocument();
    });

    test('offers an email to an organization without a record', () => {
        renderPage();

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
