import {fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {daysAgo, makeOrganization, makeOwner, makeRequest} from '@modules/administration/__tests__/fixtures';
import AdministrationPage from '@modules/administration/pages/AdministrationPage';
import {ThemeProvider} from '@utils/mui';

const mocks = vi.hoisted(() => {
    const mutation = () => ({mutate: vi.fn(), reset: vi.fn(), isPending: false, error: null as Error | null});

    return {requests: vi.fn(), organizations: vi.fn(), owners: vi.fn(), refetch: vi.fn(), approve: mutation(), decline: mutation(), change: mutation()};
});

vi.mock('@redux/hooks', () => ({useAppSelector: () => ({uid: 'admin-1'})}));
vi.mock('@modules/dashboard/hooks/useDrawer', () => ({useDrawer: () => ({toggleDrawer: vi.fn()})}));
vi.mock('@/hooks/administration.hooks', () => ({
    usePendingRequests: mocks.requests, useOrganizations: mocks.organizations, useOwners: mocks.owners,
    useApproveRequest: () => mocks.approve, useDeclineRequest: () => mocks.decline, useChangeCustomer: () => mocks.change,
}));

const loaded = (data: unknown) => ({data, isError: false, refetch: mocks.refetch});
const trial = makeOrganization('Retro', {requestedPlan: 'pro', planRequestedAt: daysAgo(0)});
const active = makeOrganization('Skyline', {status: 'active', plan: 'basic'});

function open(path = '/administration/requests') {
    render(
        <ThemeProvider>
            <MemoryRouter initialEntries={[path]}>
                <Routes>
                    <Route path='/administration/requests' element={<AdministrationPage tab='requests' />} />
                    <Route path='/administration/requests/:requestId/approve' element={<AdministrationPage tab='requests' />} />
                    <Route path='/administration/customers' element={<AdministrationPage tab='customers' />} />
                    <Route path='/administration/customers/:customerId/details' element={<AdministrationPage tab='customers' />} />
                </Routes>
            </MemoryRouter>
        </ThemeProvider>
    );
}

const finish = <Result,>(mutate: ReturnType<typeof vi.fn>, result?: Result) =>
    mutate.mockImplementation((_variables: unknown, options: {onSuccess: (value?: Result) => void}) => options.onSuccess(result));

describe('AdministrationPage', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        mocks.requests.mockReturnValue(loaded([makeRequest('r1', 'Bella Vista')]));
        mocks.organizations.mockReturnValue(loaded([trial, active]));
        mocks.owners.mockReturnValue(loaded([makeOwner('Retro', 'Mila'), makeOwner('Skyline', 'Sara')]));
        mocks.approve.error = null;
    });

    test('counts everything that waits for an answer', () => {
        open();
        expect(screen.getByLabelText('2 open')).toBeInTheDocument();
    });

    test('approves a request with a free ending for the team logins', async () => {
        finish(mocks.approve.mutate, {emailSent: true});
        mocks.organizations.mockReturnValue(loaded([trial, makeOrganization('bella-vista')]));
        open();
        fireEvent.click(screen.getByRole('button', {name: 'Approve Bella Vista'}));

        const dialog = within(await screen.findByRole('dialog', {name: /Approve Bella Vista/}));

        expect(dialog.getByText('Team members log in like maria@bella-vista-2.org')).toBeInTheDocument();
        fireEvent.click(dialog.getByRole('button', {name: 'Approve'}));

        await waitFor(() => expect(mocks.approve.mutate).toHaveBeenCalledWith({
            request: expect.objectContaining({id: 'r1'}),
            input: {organizationName: 'Bella Vista', slug: 'bella-vista-2', ownerEmail: 'elena@example.com'},
            adminId: 'admin-1',
        }, expect.anything()));
        expect(await screen.findByText(/Bella Vista is approved. Elena gets an email/)).toBeInTheDocument();
    });

    test('says when the customer was made but the email was not sent', async () => {
        finish(mocks.approve.mutate, {emailSent: false});
        open('/administration/requests/r1/approve');
        fireEvent.click(screen.getByRole('button', {name: 'Approve'}));

        expect(await screen.findByText(/the email was not sent/)).toBeInTheDocument();
    });

    test.each([['retro', /already uses this ending/], ['Bella Vista!', /small letters, numbers and dashes/]])(
        'does not approve with "%s" as the ending', async (ending, message) => {
            open('/administration/requests/r1/approve');
            fireEvent.change(screen.getByLabelText(/Ending of team logins/), {target: {value: ending}});
            fireEvent.click(screen.getByRole('button', {name: 'Approve'}));

            expect(await screen.findByText(message)).toBeInTheDocument();
            expect(mocks.approve.mutate).not.toHaveBeenCalled();
        }
    );

    test('keeps the window open with the reason when approving fails', () => {
        mocks.approve.error = new Error('An account with this email already exists.');
        open('/administration/requests/r1/approve');

        expect(within(screen.getByRole('dialog')).getByText('An account with this email already exists.')).toBeInTheDocument();
    });

    test('asks before it declines a request', () => {
        open();
        fireEvent.click(screen.getByRole('button', {name: 'Decline Bella Vista'}));
        expect(mocks.decline.mutate).not.toHaveBeenCalled();
        fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', {name: 'Decline'}));

        expect(mocks.decline.mutate).toHaveBeenCalledWith('r1', expect.anything());
    });

    test('activates the plan that was asked for', async () => {
        open();
        fireEvent.click(screen.getByRole('button', {name: 'Activate Retro'}));
        fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', {name: 'Activate plan'}));

        expect(mocks.change.mutate).toHaveBeenCalledWith({organization: trial, change: {kind: 'activate', plan: 'pro'}}, expect.anything());
    });

    test('shows customers by status and finds them by their owner', () => {
        open('/administration/customers');
        fireEvent.click(screen.getByRole('button', {name: /With a plan/}));
        expect(screen.getByText('Skyline')).toBeInTheDocument();
        expect(screen.queryByText('Retro')).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: /With a plan/}));
        fireEvent.change(screen.getByPlaceholderText('Search for organizations or owners'), {target: {value: 'mila'}});
        expect(screen.getByText('Retro')).toBeInTheDocument();
        expect(screen.queryByText('Skyline')).not.toBeInTheDocument();
    });

    test('extends a trial by a sensible number of days only', async () => {
        open('/administration/customers/Retro/details');
        fireEvent.click(screen.getByRole('button', {name: 'Extend trial'}));

        const dialog = within(screen.getByRole('dialog', {name: /Extend the trial of Retro/}));

        fireEvent.change(dialog.getByLabelText(/Extra days/), {target: {value: '0'}});
        fireEvent.click(dialog.getByRole('button', {name: 'Extend trial'}));
        expect(await dialog.findByText('Enter a number from 1 to 365')).toBeInTheDocument();
        expect(mocks.change.mutate).not.toHaveBeenCalled();

        fireEvent.change(dialog.getByLabelText(/Extra days/), {target: {value: '7'}});
        fireEvent.click(dialog.getByRole('button', {name: 'Extend trial'}));
        await waitFor(() => expect(mocks.change.mutate).toHaveBeenCalledWith({organization: trial, change: {kind: 'extend', days: 7}}, expect.anything()));
    });

    test('offers a retry when the customers cannot be read', () => {
        mocks.organizations.mockReturnValue({data: undefined, isError: true, refetch: mocks.refetch});
        open();
        fireEvent.click(screen.getByRole('button', {name: 'Retry'}));

        expect(mocks.refetch).toHaveBeenCalled();
    });
});
