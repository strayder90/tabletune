import {useEffect} from 'react';
import type {ReactNode} from 'react';
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {createWrapper} from '@/hooks/__tests__/testUtils';
import {useOrganization} from '@/hooks/organizations.hooks';
import OrganizationLockGuard from '@modules/authorization/components/OrganizationLockGuard';
import type {Organization} from '@/types/firestore';

const mocks = vi.hoisted(() => ({
    getUser: vi.fn(), getOrganization: vi.fn(), startTrial: vi.fn(), report: vi.fn(), getVenue: vi.fn(),
}));

vi.mock('@/services/users', () => ({getUser: mocks.getUser}));
vi.mock('@/services/venues', () => ({getVenue: mocks.getVenue}));
vi.mock('@/services/organizations', () => ({
    getOrganization: mocks.getOrganization,
    startTrial: mocks.startTrial,
    // Without a listener at first, so that the plain read answers. What a test reports still arrives.
    watchOrganization: () => (onValue: (value: Organization) => void, onRefused: () => void) => {
        mocks.report.mockImplementation(onValue);
        onRefused();

        return () => undefined;
    },
}));
vi.mock('@redux/hooks', () => ({useAppSelector: (selector: (state: unknown) => unknown) => selector({authentication: {user: {uid: 'u'}}, venue: {selectedVenueId: 'venue'}})}));
vi.mock('@modules/dashboard/hooks/useDashboardActions', () => ({useDashboardActions: () => ({handleLogout: vi.fn(), logoutError: null})}));

const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
const running = {id: 'u', ownerId: 'u', status: 'trial', trialDays: 30, trialStartedAt: daysAgo(3), createdAt: daysAgo(3), pausedAt: null} as Organization;
const over = {...running, trialStartedAt: daysAgo(40), createdAt: daysAgo(40)};
const paused = {...running, status: 'active', plan: 'pro', pausedAt: daysAgo(0)} as Organization;
const neverStarted = {...running, trialStartedAt: null, createdAt: daysAgo(0)};

const owner = {id: 'u', organizationId: 'u', role: 'venue_owner'};
const hostess = {id: 'u', organizationId: 'owner-1', role: 'hostess'};
const coOwner = {id: 'u', organizationId: 'owner-1', role: 'venue_owner'};

function open(path = '/dashboard', app: ReactNode = <div>The app</div>) {
    render(
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route element={<OrganizationLockGuard ownerPage={<div>Choose a plan</div>} />}>
                    <Route path='*' element={app} />
                </Route>
            </Routes>
        </MemoryRouter>,
        {wrapper: createWrapper()}
    );
}

describe('OrganizationLockGuard', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.getUser.mockResolvedValue(owner);
        mocks.getVenue.mockResolvedValue({id: 'venue', timeZone: 'UTC'});
        mocks.startTrial.mockReturnValue(new Promise(() => undefined));
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    test.each([
        ['a running trial', running],
        ['an organization from before there were records', null],
    ])('opens the app for %s', async (_what, organization) => {
        mocks.getOrganization.mockResolvedValue(organization);
        open();

        expect(await screen.findByText('The app')).toBeInTheDocument();
    });

    // One failed read must not close a restaurant during service. The rules still refuse what is not allowed.
    test('opens the app when the organization cannot be read', async () => {
        mocks.getOrganization.mockRejectedValue(new Error('offline'));
        open();

        await waitFor(() => expect(mocks.getOrganization).toHaveBeenCalled());
        expect(await screen.findByText('The app', undefined, {timeout: 5000})).toBeInTheDocument();
    });

    // The menu reads the same organization. Its failed read must not take the page away, or whatever was typed is lost.
    test('keeps the page on screen while it goes on failing to read the organization', async () => {
        const opened = vi.fn();

        function Page() {
            useOrganization('u');
            useEffect(() => { opened(); }, []);

            return <div>The app</div>;
        }

        mocks.getOrganization.mockRejectedValue(new Error('offline'));
        open('/dashboard', <Page />);
        await screen.findByText('The app');
        await waitFor(() => expect(mocks.getOrganization.mock.calls.length).toBeGreaterThan(1));
        await act(() => new Promise((resolve) => { setTimeout(resolve, 100); }));

        expect(opened).toHaveBeenCalledTimes(1);
        expect(screen.getByText('The app')).toBeInTheDocument();
    });

    test('does not say that the trial is over before the time zone of the venue is known', async () => {
        let answer: (venue: unknown) => void = () => undefined;

        mocks.getVenue.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
        mocks.getOrganization.mockResolvedValue(over);
        open();
        await waitFor(() => expect(mocks.getVenue).toHaveBeenCalled());
        expect(screen.queryByText('Choose a plan')).not.toBeInTheDocument();

        act(() => answer({id: 'venue', timeZone: 'UTC'}));
        expect(await screen.findByText('Choose a plan')).toBeInTheDocument();
    });

    test('shows neither page while the organization is unknown', async () => {
        mocks.getOrganization.mockReturnValue(new Promise(() => undefined));
        open();

        await waitFor(() => expect(mocks.getOrganization).toHaveBeenCalled());
        expect(screen.queryByText('The app')).not.toBeInTheDocument();
        expect(screen.queryByText('Choose a plan')).not.toBeInTheDocument();
    });

    test.each([['the trial is over', over], ['TableTune paused it', paused]])('shows the main owner their own page when %s', async (_why, organization) => {
        mocks.getOrganization.mockResolvedValue(organization);
        open();

        expect(await screen.findByText('Choose a plan')).toBeInTheDocument();
        expect(screen.queryByText('The app')).not.toBeInTheDocument();
    });

    test.each(['/pricing', '/admin/settings/pricing', '/admin/settings/account', '/support', '/support/message'])('still opens %s for the main owner', async (path) => {
        mocks.getOrganization.mockResolvedValue(over);
        open(path);

        expect(await screen.findByText('The app')).toBeInTheDocument();
    });

    test.each([
        ['a hostess', hostess, over, 'The free trial has ended'],
        ['a hostess', hostess, paused, 'TableTune is paused'],
        // Only the main owner can ask for a plan, so the plans would lead nowhere.
        ['a second owner', coOwner, over, 'The free trial has ended'],
    ])('sends %s to the owner, on every page', async (_who, profile, organization, title) => {
        mocks.getUser.mockResolvedValue(profile);
        mocks.getOrganization.mockResolvedValue({...organization, id: 'owner-1', ownerId: 'owner-1'});
        open('/support');

        expect(await screen.findByText(title)).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Log Out'})).toBeInTheDocument();
        expect(screen.queryByText('The app')).not.toBeInTheDocument();
    });

    test('closes an app that stays open overnight at 06:00, and not a minute earlier', async () => {
        const day = 24 * 60 * 60 * 1000;
        const midnight = Math.floor(Date.now() / day) * day;
        const goTo = (time: number) => {
            vi.setSystemTime(time);
            act(() => { document.dispatchEvent(new Event('visibilitychange')); });
        };

        vi.useFakeTimers({toFake: ['Date'], now: midnight});
        // The trial ends at 20:00, in the middle of service.
        mocks.getOrganization.mockResolvedValue({...running, trialStartedAt: new Date(midnight - 30 * day + 20 * 60 * 60 * 1000).toISOString()});
        open();
        await screen.findByText('The app');

        goTo(midnight + day + 5.98 * 60 * 60 * 1000);
        expect(screen.getByText('The app')).toBeInTheDocument();
        goTo(midnight + day + 6 * 60 * 60 * 1000);
        expect(screen.getByText('Choose a plan')).toBeInTheDocument();
    });

    test('opens again by itself when the plan is turned on, and closes at once on a pause', async () => {
        mocks.getOrganization.mockResolvedValue(over);
        open();
        await screen.findByText('Choose a plan');

        act(() => mocks.report({...over, status: 'active', plan: 'pro'}));
        expect(await screen.findByText('The app')).toBeInTheDocument();

        act(() => mocks.report(paused));
        expect(await screen.findByText('Choose a plan')).toBeInTheDocument();
    });

    test.each([
        ['right after the approval', neverStarted],
        ['long after the approval', {...neverStarted, createdAt: daysAgo(40)}],
    ])('a first login %s waits for the start of the trial, and can repeat one that failed', async (_when, organization) => {
        mocks.getOrganization.mockResolvedValue(organization);
        mocks.startTrial.mockRejectedValueOnce(new Error('offline'));
        open();

        const retry = await screen.findByRole('button', {name: 'Retry'});

        expect(screen.queryByText('Choose a plan')).not.toBeInTheDocument();
        expect(screen.queryByText('The app')).not.toBeInTheDocument();
        mocks.startTrial.mockResolvedValue(undefined);
        fireEvent.click(retry);
        await waitFor(() => expect(mocks.startTrial).toHaveBeenCalledTimes(2));

        act(() => mocks.report({...organization, trialStartedAt: daysAgo(0)}));
        expect(await screen.findByText('The app')).toBeInTheDocument();
    });
});
