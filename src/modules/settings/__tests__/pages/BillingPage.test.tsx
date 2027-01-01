import {fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {MemoryRouter, Route, Routes, useLocation} from 'react-router-dom';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {ThemeProvider} from '@utils/mui';
import BillingPage from '@modules/settings/pages/BillingPage';
import type {Organization} from '@/types/firestore';

const mocks = vi.hoisted(() => ({useOrganization: vi.fn(), requestPlan: vi.fn(), isSending: false, refetch: vi.fn()}));

vi.mock('@redux/hooks', () => ({useAppSelector: () => ({uid: 'owner-1'})}));
vi.mock('@/hooks/users.hooks', () => ({
    useUser: () => ({data: {organizationId: 'org-1'}, isLoading: false, isError: false, refetch: vi.fn()}),
    useUsersByOrganization: () => ({data: [{id: 'a'}, {id: 'b'}, {id: 'c'}]}),
}));
vi.mock('@/hooks/organizations.hooks', () => ({
    useOrganization: mocks.useOrganization,
    useRequestPlan: () => ({mutate: mocks.requestPlan, isPending: mocks.isSending, error: null, reset: vi.fn()}),
}));
vi.mock('@/hooks/useActiveVenue', () => ({
    useActiveVenue: () => ({venues: [{id: 'v1', organizationId: 'org-1'}, {id: 'v2', organizationId: 'org-1'}], venuesResolved: true}),
}));
vi.mock('@/hooks/floorMaps.hooks', () => ({useFloorMapCount: () => 1}));
vi.mock('@modules/dashboard/hooks/useDrawer', () => ({useDrawer: () => ({isDrawerOpen: false, toggleDrawer: vi.fn()})}));

const renderPage = () => render(<ThemeProvider><MemoryRouter><BillingPage /></MemoryRouter></ThemeProvider>);

/** Puts the organization in this state. */
function given(changes: Partial<Organization>) {
    const organization = {id: 'org-1', name: 'Retro Group', status: 'trial', trialDays: 30, trialStartedAt: new Date().toISOString(), createdAt: new Date().toISOString(),
        pausedAt: null, plan: null, requestedPlan: null, planRequestedAt: null, ...changes};

    mocks.useOrganization.mockReturnValue({data: organization, isLoading: false, isError: false, refetch: mocks.refetch});
}

describe('BillingPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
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

    test('sends the request for the chosen plan and period with an address for the answer', async () => {
        given({});
        renderPage();
        fireEvent.click(screen.getByRole('button', {name: 'Choose Pro'}));
        fireEvent.click(screen.getByRole('button', {name: /^Annual/}));
        fireEvent.click(screen.getByRole('button', {name: 'Request Pro'}));
        const dialog = screen.getByRole('dialog');

        expect(within(dialog).getByText('€1,499 per year')).toBeInTheDocument();
        expect(within(dialog).getByText('2 venues · 3 users · 1 floor plan')).toBeInTheDocument();
        fireEvent.click(within(dialog).getByRole('button', {name: 'Send request'}));
        expect(await within(dialog).findByText('Enter an email address')).toBeInTheDocument();
        expect(mocks.requestPlan).not.toHaveBeenCalled();

        fireEvent.change(within(dialog).getByRole('textbox', {name: /payment details/}), {target: {value: 'olga@example.com'}});
        fireEvent.change(within(dialog).getByRole('textbox', {name: 'Anything we should know?'}), {target: {value: ' Once a year? '}});
        fireEvent.click(within(dialog).getByRole('button', {name: 'Send request'}));
        await waitFor(() => expect(mocks.requestPlan).toHaveBeenCalledWith(
            {organizationId: 'org-1', request: {plan: 'pro', period: 'annual', contact: 'olga@example.com', message: 'Once a year?'}}, expect.anything()
        ));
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

    test('lets a customer who pays monthly ask for the same plan by the year', () => {
        given({status: 'active', plan: 'pro'});
        renderPage();
        expect(screen.queryByRole('button', {name: 'Request Pro'})).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: /^Annual/}));
        expect(screen.getByRole('button', {name: 'Request Pro'})).toBeInTheDocument();
    });

    // The stored period is the one of the request then, so it would be a wrong price for the plan they have.
    test('shows no price for the current plan while a request with another period waits', () => {
        given({status: 'active', plan: 'basic', billingPeriod: 'annual'});
        const {unmount} = renderPage();

        expect(screen.getByText('€529 per year')).toBeInTheDocument();
        unmount();

        given({status: 'active', plan: 'basic', billingPeriod: 'annual', requestedPlan: 'pro', planRequestedAt: new Date().toISOString()});
        renderPage();
        expect(screen.queryByText('€529 per year')).not.toBeInTheDocument();
        expect(screen.getByText(/^€1,499 per year\. Sent on/)).toBeInTheDocument();
    });

    test('leads an organization without a record to the support form, with the chosen plan', () => {
        const Form = () => `Form for ${useLocation().state.plan}, ${useLocation().state.period}`;

        render(
            <ThemeProvider>
                <MemoryRouter>
                    <Routes>
                        <Route path='/' element={<BillingPage />} />
                        <Route path='/support/message' element={<Form />} />
                    </Routes>
                </MemoryRouter>
            </ThemeProvider>
        );
        fireEvent.click(screen.getByRole('button', {name: 'Choose Pro'}));
        fireEvent.click(screen.getByRole('link', {name: 'Write to us'}));

        expect(screen.getByText('Form for pro, monthly')).toBeInTheDocument();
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

    test('sends no request when the owner changes their mind', async () => {
        given({});
        renderPage();
        fireEvent.click(screen.getByRole('button', {name: 'Request Basic'}));
        fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', {name: 'Cancel'}));

        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(mocks.requestPlan).not.toHaveBeenCalled();
    });

    test('follows the light theme, so the plans stay readable on a bright page', () => {
        /** The colour of the first thing behind the button that has one. */
        const backgroundOf = (name: string) => {
            let behind = screen.getByRole('button', {name}).parentElement;

            while (behind && !getComputedStyle(behind).backgroundColor) behind = behind.parentElement;

            return behind && getComputedStyle(behind).backgroundColor;
        };
        const dark = renderPage();
        const inTheDark = backgroundOf('Choose Pro');

        dark.unmount();
        localStorage.setItem('tabletune.theme', 'light');
        renderPage();
        expect(backgroundOf('Choose Pro')).not.toBe(inTheDark);
        localStorage.clear();
    });

    test('the request stays open while it is being sent', () => {
        given({});
        mocks.isSending = true;

        try {
            renderPage();
            fireEvent.click(screen.getByRole('button', {name: 'Choose Pro'}));
            fireEvent.click(screen.getByRole('button', {name: 'Request Pro'}));
            fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});
            expect(screen.getByRole('dialog')).toBeInTheDocument();
        } finally {
            mocks.isSending = false;
        }
    });
});
