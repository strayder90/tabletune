import {fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {ThemeProvider} from '@utils/mui';
import OrganizationLockedPage from '@modules/settings/pages/OrganizationLockedPage';
import type {Organization} from '@/types/firestore';

const mocks = vi.hoisted(() => ({organization: {} as Partial<Organization> | undefined, selectedVenueId: 'venue' as string | null, requestPlan: vi.fn(), error: null as Error | null, logout: {handleLogout: vi.fn(), isLoggingOut: false, logoutError: null as string | null},
    sendMessage: vi.fn()}));

vi.mock('@redux/hooks', () => ({useAppSelector: () => mocks.selectedVenueId}));
vi.mock('@/hooks/organizations.hooks', () => ({
    useOwnedOrganization: () => mocks.organization,
    useRequestPlan: () => ({mutate: mocks.requestPlan, isPending: false, error: mocks.error, reset: vi.fn()}),
}));
vi.mock('@modules/settings/hooks/usePlanUsage', () => ({usePlanUsage: () => ({venues: 2, users: 3, floorPlans: 1})}));
vi.mock('@modules/dashboard/hooks/useDashboardActions', () => ({useDashboardActions: () => mocks.logout}));
vi.mock('@/hooks/support.hooks', () => ({useSendSupportMessage: () => ({mutate: mocks.sendMessage, isPending: false, error: null, reset: vi.fn()})}));
vi.mock('@/hooks/useActiveVenue', () => ({useActiveVenue: () => ({})}));
vi.mock('@/hooks/users.hooks', () => ({useUser: () => ({data: {role: 'venue_owner'}})}));

const send = () => {
    fireEvent.change(screen.getByRole('textbox', {name: /payment details/}), {target: {value: 'olga@example.com'}});
    fireEvent.click(screen.getByRole('button', {name: 'Send request'}));
};

const renderPage = () => render(<ThemeProvider><MemoryRouter><OrganizationLockedPage /></MemoryRouter></ThemeProvider>);

describe('OrganizationLockedPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.organization = {id: 'org-1', name: 'Retro Group', status: 'trial', trialDays: 30, trialStartedAt: null, plan: null, requestedPlan: null, planRequestedAt: null, pausedAt: null};
        mocks.selectedVenueId = 'venue';
        mocks.error = null;
        mocks.logout.logoutError = null;
    });

    test('asks once more, with the price and what the plan is too small for, before the request is sent', async () => {
        renderPage();
        fireEvent.click(screen.getByRole('button', {name: 'Choose Basic'}));
        const dialog = screen.getByRole('dialog', {name: /Request Basic/});

        expect(within(dialog).getByText('€49 per month')).toBeInTheDocument();
        expect(within(dialog).getByText(/2 venues \(1 included\)/)).toBeInTheDocument();
        expect(mocks.requestPlan).not.toHaveBeenCalled();

        send();
        await waitFor(() => expect(mocks.requestPlan).toHaveBeenCalledWith(
            {organizationId: 'org-1', request: {plan: 'basic', period: 'monthly', contact: 'olga@example.com', message: null}}, expect.anything()
        ));
    });

    test('closes the window once the request has arrived, and sends nothing on Cancel', async () => {
        mocks.requestPlan.mockImplementation((_request: unknown, options: {onSuccess: () => void}) => options.onSuccess());
        renderPage();
        fireEvent.click(screen.getByRole('button', {name: 'Choose Pro'}));
        fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(mocks.requestPlan).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', {name: 'Choose Pro'}));
        send();
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });

    test('says why a request did not arrive', () => {
        mocks.error = new Error('offline');
        renderPage();
        fireEvent.click(screen.getByRole('button', {name: 'Choose Pro'}));

        expect(within(screen.getByRole('dialog')).getByRole('alert')).toBeInTheDocument();
    });

    test('shows the request that waits, and still lets the owner choose another plan', () => {
        mocks.organization = {...mocks.organization, requestedPlan: 'pro', planRequestedAt: new Date().toISOString()};
        renderPage();

        expect(screen.getByText('We have your request for Pro')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Pro requested'})).toBeDisabled();
        expect(screen.getByRole('button', {name: 'Choose Basic'})).toBeEnabled();

        // Paying by the year is another request.
        fireEvent.click(screen.getByRole('button', {name: /^Annual/}));
        expect(screen.getByRole('button', {name: 'Choose Pro'})).toBeEnabled();
    });

    test('offers no plan during a pause, which only TableTune can end', () => {
        mocks.organization = {...mocks.organization, status: 'active', plan: 'pro', pausedAt: new Date().toISOString()};
        renderPage();

        expect(screen.getByRole('heading', {name: 'Your organization is paused'})).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /^Choose/})).not.toBeInTheDocument();
    });

    test('a paused owner writes to us without leaving the page, and can use email instead', async () => {
        mocks.organization = {...mocks.organization, pausedAt: new Date().toISOString()};
        mocks.sendMessage.mockImplementation((_message: unknown, options: {onSuccess: () => void}) => options.onSuccess());
        renderPage();
        fireEvent.click(screen.getByRole('button', {name: 'Write to us'}));
        const form = within(screen.getByRole('dialog', {name: /Send a message/}));

        expect(form.getByRole('link', {name: /@/})).toHaveAttribute('href', expect.stringMatching(/^mailto:/));
        fireEvent.change(form.getByRole('textbox', {name: 'What would you like to know?'}), {target: {value: 'Why are we paused?'}});
        fireEvent.change(form.getByRole('textbox', {name: 'How can we reach you?'}), {target: {value: 'olga@example.com'}});
        fireEvent.click(form.getByRole('button', {name: 'Send message'}));

        const note = await screen.findByText('Your message was sent. We will get back to you.');

        expect(mocks.sendMessage).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
            topic: 'question', text: 'Why are we paused?', contact: 'olga@example.com', venueName: null, page: null,
        }), expect.anything());
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        fireEvent.click(within(note.closest('[role="alert"], [role="status"]') as HTMLElement).getByRole('button', {name: /close/i}));
        await waitFor(() => expect(note).not.toBeInTheDocument());

        // The next message is a question too.
        fireEvent.click(screen.getByRole('button', {name: 'Write to us'}));
        expect(within(screen.getByRole('dialog')).getByRole('radio', {name: 'Question'})).toBeChecked();
        expect(within(screen.getByRole('dialog')).getByRole('textbox', {name: 'What would you like to know?'})).toHaveValue('');
    });

    test('keeps what a paused owner wrote when the window is closed', async () => {
        mocks.organization = {...mocks.organization, pausedAt: new Date().toISOString()};
        renderPage();
        fireEvent.click(screen.getByRole('button', {name: 'Write to us'}));
        fireEvent.change(screen.getByRole('textbox', {name: 'What would you like to know?'}), {target: {value: 'Why are we paused?'}});
        fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

        fireEvent.click(screen.getByRole('button', {name: 'Write to us'}));
        expect(screen.getByRole('textbox', {name: 'What would you like to know?'})).toHaveValue('Why are we paused?');
    });

    // Account and Support would send an owner without a venue to the setup, which is locked too.
    test('without a venue it leads only to where the owner can go', () => {
        mocks.selectedVenueId = null;
        renderPage();

        expect(screen.queryByRole('link', {name: 'Account'})).not.toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Write to us'})).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Log Out'})).toBeInTheDocument();
    });

    test('lets a locked-out owner log out, and says why when that fails', () => {
        mocks.logout.logoutError = 'Network error. Check your connection and try again.';
        renderPage();

        expect(screen.getByRole('alert')).toHaveTextContent('Network error');
        fireEvent.click(screen.getByRole('button', {name: 'Log Out'}));
        expect(mocks.logout.handleLogout).toHaveBeenCalledOnce();
    });

    test('claims nothing about an organization that has not loaded', () => {
        mocks.organization = undefined;
        renderPage();

        expect(screen.queryByRole('heading')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /Choose/})).not.toBeInTheDocument();
    });
});
