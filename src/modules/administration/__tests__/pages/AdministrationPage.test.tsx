import {useMemo} from 'react';
import {fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {FirestoreServiceError} from '@/services/errors';
import {daysAgo, makeOrganization, makeOwner, makePayment, makeRequest} from '@modules/administration/__tests__/fixtures';
import AdministrationPage from '@modules/administration/pages/AdministrationPage';
import {DrawerContextProvider} from '@modules/dashboard/hooks/useDrawer';
import {ThemeProvider} from '@utils/mui';
import type {AppUser, CustomerPayments, Organization} from '@/types/firestore';
import {formatDateTime} from '@/utils/date-utils';
import {getDeletionWindow} from '@/utils/organizationDeletion';

const mocks = vi.hoisted(() => {
    const mutation = () => ({mutate: vi.fn(), reset: vi.fn(), isPending: false, error: null as Error | null});

    return {requests: vi.fn(), organizations: vi.fn(), owners: vi.fn(), payments: vi.fn(), refetch: vi.fn(), approve: mutation(), decline: mutation(), change: mutation(),
        markSent: mutation()};
});

vi.mock('@redux/hooks', () => ({useAppSelector: () => ({uid: 'admin-1'})}));
vi.mock('@/hooks/support.hooks', () => ({useNewSupportCounts: () => ({data: undefined})}));
vi.mock('@/hooks/administration.hooks', () => ({
    usePendingRequests: mocks.requests, useOrganizations: mocks.organizations, useAllPayments: () => mocks.payments(), usePaymentSummary: () => ({data: null}),
    useOwners: (enabled: boolean) => enabled ? mocks.owners() : {data: undefined, isError: false},
    useCustomerAccounts: (organizations: Organization[]) => {
        const owners: AppUser[] | undefined = mocks.owners().data;
        const {data: payments, isError}: {data?: CustomerPayments[]; isError: boolean} = mocks.payments();

        return useMemo(() => ({
            owners: (owners ?? []).filter(({id}) => organizations.some(({ownerId}) => ownerId === id)),
            payments: payments ? organizations.map(({id}) => payments.find((item) => item.id === id) ?? {id, organizationName: id, entries: []}) : [],
            paymentsFailed: isError,
        }), [organizations, owners, payments, isError]);
    },
    useOrganizationUsage: () => ({data: {venues: 1, users: 18, floorPlans: 3}}),
    useApproveRequest: () => mocks.approve, useDeclineRequest: () => mocks.decline, useChangeCustomer: () => mocks.change,
    useMarkWelcomeSent: () => mocks.markSent,
}));

const loaded = (data: unknown) => ({data, isError: false, refetch: mocks.refetch});
const trial = makeOrganization('Retro', {
    requestedPlan: 'pro', billingPeriod: 'annual', planRequestedAt: daysAgo(0), planContact: 'olga.private@example.com', planMessage: 'Can we pay once a year?',
});
const active = makeOrganization('Skyline', {status: 'active', plan: 'basic'});

function pageAt(path: string) {
    return (
        <ThemeProvider>
            <DrawerContextProvider>
                <MemoryRouter initialEntries={[path]}>
                    <Routes>
                        <Route path='/administration/requests' element={<AdministrationPage tab='requests' />} />
                        <Route path='/administration/requests/:requestId/approve' element={<AdministrationPage tab='requests' />} />
                        <Route path='/administration/requests/:organizationId/plan' element={<AdministrationPage tab='requests' />} />
                        <Route path='/administration/customers' element={<AdministrationPage tab='customers' />} />
                        <Route path='/administration/customers/:customerId/details' element={<AdministrationPage tab='customers' />} />
                    </Routes>
                </MemoryRouter>
            </DrawerContextProvider>
        </ThemeProvider>
    );
}

const open = (path = '/administration/requests') => render(pageAt(path));

const finish = <Result,>(mutate: ReturnType<typeof vi.fn>, result?: Result) =>
    mutate.mockImplementation((_variables: unknown, options: {onSuccess: (value?: Result) => void}) => options.onSuccess(result));

describe('AdministrationPage', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        mocks.requests.mockReturnValue(loaded([makeRequest('r1', 'Bella Vista')]));
        mocks.organizations.mockReturnValue(loaded([trial, active]));
        mocks.owners.mockReturnValue(loaded([makeOwner('Retro', 'Mila'), makeOwner('Skyline', 'Sara')]));
        mocks.payments.mockReturnValue(loaded([]));
        mocks.approve.error = null;
        mocks.change.error = null;
        mocks.change.isPending = false;
        mocks.approve.isPending = false;
    });

    test('counts everything that waits for an answer', () => {
        open();
        expect(screen.getByLabelText('2 open')).toBeInTheDocument();
    });

    describe('on a phone', () => {
        beforeEach(() => {
            const {matchMedia} = window;

            vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({...matchMedia(query), matches: query.includes('max-width')}));
        });

        afterEach(() => {
            vi.restoreAllMocks();
        });

        test('the bar at the bottom opens the other pages, and a page closes the menu again', () => {
            open();
            // By label: jsdom has the width of a desktop, where the styles hide the bar.
            const entry = (label: RegExp) => screen.getByLabelText(label, {selector: 'button'});

            expect(screen.getByRole('heading', {name: 'Requests'})).toBeInTheDocument();

            fireEvent.click(entry(/^Menu/));
            expect(entry(/^Menu/)).toHaveClass('Mui-selected');

            fireEvent.click(entry(/^Customers/));
            expect(screen.getByRole('heading', {name: 'Customers'})).toBeInTheDocument();
            expect(entry(/^Menu/)).not.toHaveClass('Mui-selected');
            expect(entry(/^Customers/)).toHaveClass('Mui-selected');
        });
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
        const welcome = within(await screen.findByRole('dialog', {name: /Send Elena a welcome message/}));
        expect(welcome.getByLabelText('To')).toHaveValue('elena@example.com');
        expect(welcome.getByText('Bella Vista is approved. The password email is on its way.')).toBeInTheDocument();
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
        mocks.approve.error = new FirestoreServiceError('auth/email-already-in-use', 'EMAIL_EXISTS');
        open('/administration/requests/r1/approve');

        expect(within(screen.getByRole('dialog')).getByText('This email is already in use')).toBeInTheDocument();
    });

    test('asks before it declines a request', () => {
        open();
        fireEvent.click(screen.getByRole('button', {name: 'Decline Bella Vista'}));
        expect(mocks.decline.mutate).not.toHaveBeenCalled();
        fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', {name: 'Decline'}));

        expect(mocks.decline.mutate).toHaveBeenCalledWith('r1', expect.anything());
    });

    test('activates the plan that was asked for, and says so', async () => {
        finish(mocks.change.mutate);
        open();
        fireEvent.click(screen.getByRole('button', {name: 'Activate Retro'}));
        fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', {name: 'Activate plan'}));

        expect(mocks.change.mutate).toHaveBeenCalledWith({organization: trial, change: {kind: 'activate', plan: 'pro', period: 'annual'}}, expect.anything());
        expect(await screen.findByText('Retro now has the Pro plan. The whole team has full access.')).toBeInTheDocument();
    });

    test('canceling an edited plan restores the requested plan the next time it opens', async () => {
        open();
        const activate = screen.getByRole('button', {name: 'Activate Retro'});

        fireEvent.click(activate);
        fireEvent.mouseDown(screen.getByRole('combobox', {name: /Plan/}));
        fireEvent.click(screen.getByRole('option', {name: /Enterprise/}));
        expect(await screen.findByRole('combobox', {name: /Plan/})).toHaveTextContent('Enterprise, €2,149 / year');
        fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(mocks.change.mutate).not.toHaveBeenCalled();

        fireEvent.click(activate);
        expect(screen.getByRole('combobox', {name: /Plan/})).toHaveTextContent('Pro, €1,499 / year');
    });

    describe('an owner who wants the organization deleted', () => {
        afterEach(() => { vi.restoreAllMocks(); });

        const leaving = makeOrganization('Skyline', {status: 'active', plan: 'basic', deletionRequestedAt: daysAgo(0), deletionReason: 'We close in May.'});
        const deleteFrom = formatDateTime(getDeletionWindow(leaving.deletionRequestedAt!).from);

        function startToDelete() {
            fireEvent.click(screen.getByRole('button', {name: 'Delete Skyline'}));
            const dialog = within(screen.getByRole('dialog', {name: 'Delete Skyline?'}));
            fireEvent.change(dialog.getByRole('textbox', {name: /to confirm/}), {target: {value: 'Skyline'}});

            return dialog;
        }

        test.each([['a phone', true], ['a computer', false]])('is listed on %s, whoever asked first on top, and can be deleted from there', (_device, isPhone) => {
            const {matchMedia} = window;

            if (isPhone) vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({...matchMedia(query), matches: query.includes('max-width')}));
            mocks.organizations.mockReturnValue(loaded([leaving, makeOrganization('Earlier', {deletionRequestedAt: daysAgo(1)}), trial]));
            open();

            expect(screen.getAllByRole('button', {name: /^Delete /}).map((button) => button.getAttribute('aria-label'))).toEqual(['Delete Earlier', 'Delete Skyline']);
            expect(screen.getByText('We close in May.')).toBeInTheDocument();
            expect(screen.getByText(new RegExp(deleteFrom))).toBeInTheDocument();
            expect(screen.queryAllByRole('table').length > 0).toBe(!isPhone);
            fireEvent.click(startToDelete().getByRole('button', {name: 'Delete'}));
            expect(mocks.change.mutate).toHaveBeenCalledWith({organization: leaving, change: {kind: 'delete'}}, expect.anything());
        });

        test('is not deleted any more when they cancel while the window is open', () => {
            mocks.organizations.mockReturnValue(loaded([leaving]));
            const view = open();
            const dialog = startToDelete();

            expect(dialog.getByRole('button', {name: 'Delete'})).toBeEnabled();
            mocks.organizations.mockReturnValue(loaded([active]));
            view.rerender(pageAt('/administration/requests'));

            expect(dialog.getByText(/The owner has just cancelled the request/)).toBeInTheDocument();
            expect(dialog.getByRole('button', {name: 'Delete'})).toBeDisabled();
        });

        test('shows that in the details of the customer', () => {
            mocks.organizations.mockReturnValue(loaded([leaving]));
            open('/administration/customers/Skyline/details');
            const details = within(screen.getByRole('dialog', {name: /Skyline/}));

            expect(details.getByText('We close in May.')).toBeInTheDocument();
            expect(details.getByText(deleteFrom)).toBeInTheDocument();
        });
    });

    test('asks before it declines a plan', () => {
        open();
        fireEvent.click(screen.getByRole('button', {name: 'Decline Retro'}));
        const dialog = within(screen.getByRole('dialog', {name: 'Decline the plan of Retro?'}));

        expect(dialog.getByText(/^Pro is not activated/)).toBeInTheDocument();
        expect(mocks.change.mutate).not.toHaveBeenCalled();
        fireEvent.click(dialog.getByRole('button', {name: 'Decline'}));

        expect(mocks.change.mutate).toHaveBeenCalledWith({organization: trial, change: {kind: 'declinePlan', period: null}}, expect.anything());
    });

    // The request had replaced the period of the plan they have and paid for.
    test('gives a customer the paid period back when it declines their other plan', () => {
        const waiting = makeOrganization('Retro', {status: 'active', plan: 'basic', requestedPlan: 'pro', billingPeriod: 'monthly', planRequestedAt: daysAgo(0)});

        mocks.organizations.mockReturnValue(loaded([waiting]));
        // Without the payments it would store a guess.
        mocks.payments.mockReturnValue({data: undefined, isError: true, refetch: mocks.refetch});
        const {unmount} = open();
        fireEvent.click(screen.getByRole('button', {name: 'Decline Retro'}));
        expect(within(screen.getByRole('dialog')).getByRole('button', {name: 'Decline'})).toBeDisabled();
        unmount();

        mocks.payments.mockReturnValue(loaded([{id: 'Retro', entries: [makePayment('year', {months: 12})]}]));
        open();
        fireEvent.click(screen.getByRole('button', {name: 'Decline Retro'}));
        fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', {name: 'Decline'}));

        expect(mocks.change.mutate).toHaveBeenCalledWith({organization: waiting, change: {kind: 'declinePlan', period: 'annual'}}, expect.anything());
    });

    test.each([
        ['Pause', 'Pause Skyline?', active, 'pause', 'Skyline is paused for the whole team.'],
        ['Turn on', 'Turn on Skyline?', {...active, pausedAt: daysAgo(1)}, 'resume', 'Skyline is turned on again.'],
    ])('asks before "%s", changes that customer and says that it worked', async (button, title, organization, kind, message) => {
        finish(mocks.change.mutate);
        mocks.organizations.mockReturnValue(loaded([trial, organization]));
        open('/administration/customers/Skyline/details');
        fireEvent.click(screen.getByRole('button', {name: button}));
        const dialog = within(screen.getByRole('dialog', {name: title}));

        expect(mocks.change.mutate).not.toHaveBeenCalled();
        fireEvent.click(dialog.getByRole('button', {name: button}));

        expect(mocks.change.mutate).toHaveBeenCalledWith({organization, change: {kind}}, expect.anything());
        expect(await screen.findByText(message)).toBeInTheDocument();
    });

    test('the button next to the actions closes the details', async () => {
        open('/administration/customers/Skyline/details');
        fireEvent.click(within(screen.getByRole('dialog', {name: /Skyline/})).getByRole('button', {name: 'Close'}));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });

    test('takes the last message away when the next change begins', async () => {
        finish(mocks.change.mutate);
        open('/administration/customers/Skyline/details');
        fireEvent.click(screen.getByRole('button', {name: 'Pause'}));
        fireEvent.click(within(screen.getByRole('dialog', {name: 'Pause Skyline?'})).getByRole('button', {name: 'Pause'}));
        await screen.findByText('Skyline is paused for the whole team.');

        fireEvent.click(await screen.findByRole('button', {name: 'Activate plan'}));
        await waitFor(() => expect(screen.queryByText('Skyline is paused for the whole team.')).not.toBeInTheDocument());
    });

    test('keeps the window open with the reason when a change fails, and does not say that it worked', () => {
        mocks.change.error = new FirestoreServiceError('unavailable', 'x');
        open('/administration/customers/Skyline/details');
        fireEvent.click(screen.getByRole('button', {name: 'Pause'}));
        const dialog = within(screen.getByRole('dialog', {name: 'Pause Skyline?'}));

        fireEvent.click(dialog.getByRole('button', {name: 'Pause'}));
        expect(dialog.getByText('The change wasn’t saved')).toBeInTheDocument();
        expect(screen.queryByText(/is paused/)).not.toBeInTheDocument();
    });

    test('sends the password email again to an owner who never logged in, and says so', async () => {
        finish(mocks.change.mutate);
        mocks.organizations.mockReturnValue(loaded([makeOrganization('Retro', {trialStartedAt: null})]));
        open('/administration/customers');
        fireEvent.click(screen.getByRole('button', {name: 'Actions for Retro'}));
        fireEvent.click(screen.getByRole('menuitem', {name: /password email/i}));
        const dialog = within(await screen.findByRole('dialog', {name: 'Send the password email again?'}));

        expect(dialog.getByText(/mila@example\.com/)).toBeInTheDocument();
        expect(mocks.change.mutate).not.toHaveBeenCalled();
        fireEvent.click(dialog.getByRole('button', {name: 'Send email'}));

        expect(mocks.change.mutate.mock.calls[0]![0]).toMatchObject({change: {kind: 'sendPasswordEmail', email: 'mila@example.com'}});
        expect(await screen.findByText('The email to mila@example.com is on its way.')).toBeInTheDocument();
    });

    test('reopens the welcome draft from the menu without an approval banner or a saved edit', async () => {
        mocks.organizations.mockReturnValue(loaded([makeOrganization('Retro', {trialStartedAt: null})]));
        open('/administration/customers');
        const show = async () => {
            fireEvent.click(screen.getByRole('button', {name: 'Actions for Retro'}));
            fireEvent.click(screen.getByRole('menuitem', {name: 'Send welcome message'}));

            return within(await screen.findByRole('dialog', {name: /Send Mila a welcome message/}));
        };
        const dialog = await show();
        expect(dialog.getByLabelText('To')).toHaveValue('mila@example.com');
        expect(dialog.queryByRole('alert')).not.toBeInTheDocument();
        fireEvent.change(dialog.getByLabelText('Message'), {target: {value: 'Custom draft'}});
        fireEvent.click(dialog.getByRole('button', {name: 'Not now'}));
        expect((await show()).getByLabelText('Message')).not.toHaveValue('Custom draft');
        expect(mocks.change.mutate).not.toHaveBeenCalled();
    });

    describe('welcome message that was not sent', () => {
        const unwelcomed = (id: string, days: number) => makeOrganization(id, {trialStartedAt: null, createdAt: daysAgo(days)});

        test.each(['/administration/requests', '/administration/customers'])('reminds on %s until it is marked as sent', async (path) => {
            finish(mocks.markSent.mutate);
            mocks.organizations.mockReturnValue(loaded([unwelcomed('Retro', 1), active]));
            const {unmount} = open(path);

            expect(screen.getByRole('alert')).toHaveTextContent('You have not sent a welcome message yet to this organization: Retro');
            fireEvent.click(screen.getByRole('button', {name: 'Write the email to Retro'}));
            const dialog = within(await screen.findByRole('dialog', {name: /Send Mila a welcome message/}));
            fireEvent.click(dialog.getByRole('button', {name: 'Mark as sent'}));

            expect(mocks.markSent.mutate).toHaveBeenCalledWith('Retro', expect.anything());
            expect(await screen.findByText('The welcome message to Retro is marked as sent.')).toBeInTheDocument();

            unmount();
            mocks.organizations.mockReturnValue(loaded([{...unwelcomed('Retro', 1), welcomeSentAt: daysAgo(0)}, active]));
            open(path);
            expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        });

        test('goes away with the X, and comes back only for a customer who is new since then', () => {
            const retro = unwelcomed('Retro', 1);
            mocks.organizations.mockReturnValue(loaded([retro]));
            open('/administration/customers');

            fireEvent.click(screen.getByRole('button', {name: 'Close reminder'}));
            expect(screen.queryByRole('alert')).not.toBeInTheDocument();
            expect(screen.getByText('Pending')).toBeInTheDocument();

            mocks.organizations.mockReturnValue(loaded([retro, unwelcomed('Bistro', 0)]));
            fireEvent.click(screen.getByRole('button', {name: /^Requests/}));
            expect(screen.getByRole('alert')).toHaveTextContent('yet to this organization: Bistro');
        });

        test('names whoever has waited longest first and counts the rest, but marks everybody in the list', () => {
            const names = ['One', 'Two', 'Three', 'Four'];
            mocks.organizations.mockReturnValue(loaded(names.map((name, index) => unwelcomed(name, 9 - index))));
            mocks.owners.mockReturnValue(loaded(names.map((name) => makeOwner(name, 'Mila'))));
            open('/administration/customers');

            const banner = within(screen.getByRole('alert'));
            expect(banner.getByText('4 customers still wait for your welcome message')).toBeInTheDocument();
            expect(banner.getAllByRole('button', {name: /^Write/}).map((button) => button.getAttribute('aria-label'))).toEqual(['Write the email to One', 'Write the email to Two', 'Write the email to Three']);
            expect(banner.getByText(/And 1 more/)).toBeInTheDocument();
            expect(screen.getAllByText('Pending')).toHaveLength(4);
            expect(screen.getByLabelText('4 open')).toBeInTheDocument();
        });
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

    test('finds organizations while the owners are still loading, and does not call the search empty yet', () => {
        const {rerender} = open('/administration/customers');
        const searchFor = (value: string) => fireEvent.change(screen.getByPlaceholderText('Search for organizations or owners'), {target: {value}});

        mocks.owners.mockReturnValue(loaded(undefined));
        searchFor('sky');
        expect(screen.getByText('Skyline')).toBeInTheDocument();
        searchFor('mila');
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByText('No customers found')).not.toBeInTheDocument();

        mocks.owners.mockReturnValue(loaded([makeOwner('Retro', 'Mila')]));
        rerender(pageAt('/administration/customers'));
        expect(screen.getByText('Retro')).toBeInTheDocument();
    });

    test('closing an invalid extension clears the draft and its error before reopening', async () => {
        open('/administration/customers/Retro/details');
        const extend = screen.getByRole('button', {name: 'Extend trial'});

        fireEvent.click(extend);
        const dialog = within(screen.getByRole('dialog', {name: /Extend the trial of Retro/}));
        const days = dialog.getByLabelText<HTMLInputElement>(/Extra days/);
        const initial = days.value;

        fireEvent.change(days, {target: {value: '366'}});
        fireEvent.click(dialog.getByRole('button', {name: 'Extend trial'}));
        expect(await dialog.findByText('Enter a number from 1 to 365')).toBeInTheDocument();
        fireEvent.click(dialog.getByRole('button', {name: 'Close dialog'}));
        await waitFor(() => expect(screen.queryByRole('dialog', {name: /Extend the trial/})).not.toBeInTheDocument());
        fireEvent.click(extend);
        expect(screen.getByLabelText(/Extra days/)).toHaveValue(initial);
        expect(screen.getByLabelText(/Extra days/)).toBeValid();
        expect(mocks.change.mutate).not.toHaveBeenCalled();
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

    test('shows what the owner asks for and how to reach them, and answers from there', async () => {
        finish(mocks.change.mutate);
        open();
        fireEvent.click(screen.getByText('Retro'));
        const details = within(await screen.findByRole('dialog', {name: /Retro/}));

        expect(details.getByText('Can we pay once a year?')).toBeInTheDocument();
        expect(details.getByText('1 venue · 18 users · 3 floor plans')).toBeInTheDocument();
        expect(details.getByRole('link', {name: 'Answer'})).toHaveAttribute('href', expect.stringMatching(/^mailto:olga\.private@example\.com\?/));

        fireEvent.click(details.getByRole('button', {name: 'Activate'}));
        fireEvent.click(within(screen.getByRole('dialog', {name: 'Activate Retro'})).getByRole('button', {name: 'Activate plan'}));
        expect(mocks.change.mutate).toHaveBeenCalledWith({organization: trial, change: {kind: 'activate', plan: 'pro', period: 'annual'}}, expect.anything());
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });

    describe('payments', () => {
        const openWindow = async () => {
            open('/administration/customers/Skyline/details');
            fireEvent.click(screen.getByRole('button', {name: 'Mark as paid'}));

            return within(await screen.findByRole('dialog', {name: 'Payment from Skyline'}));
        };
        const sent = () => mocks.change.mutate.mock.calls[0]![0].change;

        test('writes down the price of the plan for the chosen time, and says so', async () => {
            finish(mocks.change.mutate);
            const dialog = await openWindow();

            expect(dialog.getByRole('textbox', {name: 'Amount'})).toHaveValue('49');
            fireEvent.mouseDown(dialog.getByRole('combobox', {name: /Paid for/}));
            fireEvent.click(screen.getByRole('option', {name: '12 months'}));
            expect(dialog.getByRole('textbox', {name: 'Amount'})).toHaveValue('529');
            fireEvent.click(dialog.getByRole('button', {name: 'Mark as paid'}));

            expect(await screen.findByText('The payment of Skyline is saved: €529 · 12 months.')).toBeInTheDocument();
            expect(sent()).toMatchObject({kind: 'recordPayment', payment: {plan: 'basic', amount: 529, months: 12, note: null}});
        });

        test('sends the very same payment again after a lost answer, also when the first try is in the list by then', async () => {
            const path = '/administration/customers/Skyline/details';
            const {rerender} = open(path);

            fireEvent.click(screen.getByRole('button', {name: 'Mark as paid'}));
            const dialog = within(await screen.findByRole('dialog', {name: 'Payment from Skyline'}));
            const press = () => fireEvent.click(dialog.getByRole('button', {name: 'Mark as paid'}));
            const sentPayments = () => mocks.change.mutate.mock.calls.map(([{change}]) => change.payment);

            press();
            await waitFor(() => expect(sentPayments()).toHaveLength(1));
            mocks.payments.mockReturnValue(loaded([{id: 'Skyline', organizationName: 'Skyline', entries: sentPayments()}]));
            rerender(pageAt(path));
            press();
            await waitFor(() => expect(sentPayments()).toHaveLength(2));
            expect(sentPayments()[1]).toEqual(sentPayments()[0]);
        });

        test('begins with a year for a customer on annual billing', async () => {
            mocks.organizations.mockReturnValue(loaded([{...active, billingPeriod: 'annual'}]));
            const dialog = await openWindow();

            expect(dialog.getByRole('combobox', {name: /Paid for/})).toHaveTextContent('12 months');
            expect(dialog.getByRole('textbox', {name: 'Amount'})).toHaveValue('529');
        });

        test('keeps an amount that was typed by hand when the time changes', async () => {
            const dialog = await openWindow();

            fireEvent.change(dialog.getByRole('textbox', {name: 'Amount'}), {target: {value: '499,50'}});
            fireEvent.mouseDown(dialog.getByRole('combobox', {name: /Paid for/}));
            fireEvent.click(screen.getByRole('option', {name: '12 months'}));
            fireEvent.click(dialog.getByRole('button', {name: 'Mark as paid'}));

            await waitFor(() => expect(mocks.change.mutate).toHaveBeenCalled());
            expect(sent()).toMatchObject({payment: {amount: 499.5, months: 12}});
        });

        test('takes no payment without an amount or from the future', async () => {
            const dialog = await openWindow();

            fireEvent.change(dialog.getByRole('textbox', {name: 'Amount'}), {target: {value: '0'}});
            fireEvent.change(dialog.getByLabelText(/Paid on/), {target: {value: `${daysAgo(-2).slice(0, 10)}T12:00`}});
            fireEvent.click(dialog.getByRole('button', {name: 'Mark as paid'}));

            expect(await dialog.findByText(/Enter an amount/)).toBeInTheDocument();
            expect(dialog.getByText('This is in the future')).toBeInTheDocument();
            expect(mocks.change.mutate).not.toHaveBeenCalled();
        });

        test('takes back a payment only after a question', async () => {
            const payment = makePayment('wrong', {note: 'Invoice 12'});

            mocks.payments.mockReturnValue(loaded([{id: 'Skyline', organizationName: 'Skyline', entries: [payment]}]));
            open('/administration/customers/Skyline/details');
            expect(screen.getByText('Invoice 12')).toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: /^Remove the payment/}));
            const dialog = within(await screen.findByRole('dialog', {name: 'Remove this payment?'}));

            expect(mocks.change.mutate).not.toHaveBeenCalled();
            fireEvent.click(dialog.getByRole('button', {name: 'Remove'}));
            expect(sent()).toEqual({kind: 'removePayment', payment});
        });

        test('says that they are missing, and the customers still work', () => {
            mocks.payments.mockReturnValue({data: undefined, isError: true});
            open('/administration/customers');

            expect(screen.getByText(/payments could not be loaded/)).toBeInTheDocument();
            expect(screen.getByText('Skyline')).toBeInTheDocument();
            expect(screen.queryByText('Pending')).not.toBeInTheDocument();
        });
    });

    test('deletes a customer only after their name was typed', async () => {
        finish(mocks.change.mutate);
        open('/administration/customers');
        fireEvent.click(screen.getByRole('button', {name: 'Actions for Skyline'}));
        fireEvent.click(screen.getByRole('menuitem', {name: 'Delete'}));
        const dialog = within(await screen.findByRole('dialog', {name: 'Delete Skyline?'}));
        const confirm = dialog.getByRole('button', {name: 'Delete'});
        const name = dialog.getByRole('textbox', {name: /to confirm/});

        fireEvent.change(name, {target: {value: 'Sky'}});
        expect(confirm).toBeDisabled();
        fireEvent.submit(name);
        expect(mocks.change.mutate).not.toHaveBeenCalled();

        fireEvent.change(name, {target: {value: 'Skyline'}});
        fireEvent.click(confirm);
        expect(mocks.change.mutate).toHaveBeenCalledWith({organization: active, change: {kind: 'delete'}}, expect.anything());
        expect(await screen.findByText(/^Skyline is deleted/)).toBeInTheDocument();
    });

    test('offers a retry when the customers cannot be read', () => {
        mocks.organizations.mockReturnValue({data: undefined, isError: true, refetch: mocks.refetch});
        open();
        fireEvent.click(screen.getByRole('button', {name: 'Retry'}));

        expect(mocks.refetch).toHaveBeenCalled();
    });

    test('shows that it is loading, and then says that nothing is waiting', () => {
        mocks.requests.mockReturnValue(loaded(undefined));
        const {rerender} = open();

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        mocks.requests.mockReturnValue(loaded([]));
        mocks.organizations.mockReturnValue(loaded([active]));
        rerender(pageAt('/administration/requests'));
        expect(screen.getByText('No open requests')).toBeInTheDocument();
    });

    test('answers whoever asked first, also when an old request has no date', () => {
        mocks.organizations.mockReturnValue(loaded([]));
        mocks.requests.mockReturnValue(loaded([
            makeRequest('new', 'Newest'), makeRequest('old', 'Oldest', {createdAt: daysAgo(5)}), makeRequest('undated', 'Undated', {createdAt: undefined}),
        ]));
        open();

        expect(screen.getAllByRole('button', {name: /^Approve /}).map((button) => button.getAttribute('aria-label')))
            .toEqual(['Approve Undated', 'Approve Oldest', 'Approve Newest']);
    });

    test('a declined request closes its window and says so', async () => {
        finish(mocks.decline.mutate);
        open();
        fireEvent.click(screen.getByRole('button', {name: 'Decline Bella Vista'}));
        fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', {name: 'Decline'}));

        expect(await screen.findByText('The request of Bella Vista is declined.')).toBeInTheDocument();
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        fireEvent.click(screen.getByRole('button', {name: 'Close'}));
        await waitFor(() => expect(screen.queryByText('The request of Bella Vista is declined.')).not.toBeInTheDocument());
    });

    test('a request stays when declining fails or is called off', async () => {
        mocks.decline.error = new FirestoreServiceError('unavailable', 'x');
        open();
        fireEvent.click(screen.getByRole('button', {name: 'Decline Bella Vista'}));
        const dialog = within(screen.getByRole('dialog'));

        expect(dialog.getByText('The request wasn’t declined')).toBeInTheDocument();
        fireEvent.click(dialog.getByRole('button', {name: 'Cancel'}));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(mocks.decline.mutate).not.toHaveBeenCalled();
        mocks.decline.error = null;
    });

    test('opens a customer from the list, with their payments from new to old', async () => {
        mocks.payments.mockReturnValue(loaded([{id: 'Skyline', organizationName: 'Skyline', entries: [
            makePayment('old', {paidAt: daysAgo(40), note: 'Invoice 1'}), makePayment('new', {paidAt: daysAgo(3), note: 'Invoice 2'}),
        ]}]));
        open('/administration/customers');
        fireEvent.click(screen.getByText('Skyline'));
        const details = within(await screen.findByRole('dialog', {name: /Skyline/}));

        expect(details.getAllByText(/^Invoice/).map(({textContent}) => textContent)).toEqual(['Invoice 2', 'Invoice 1']);
    });

    test('says what is missing about a customer whose owner has no profile and no welcome message yet', async () => {
        mocks.owners.mockReturnValue(loaded([]));
        mocks.organizations.mockReturnValue(loaded([makeOrganization('Retro', {trialStartedAt: null})]));
        open('/administration/customers/Retro/details');

        expect(within(screen.getByRole('dialog', {name: /Retro/})).getByText('Not sent yet')).toBeInTheDocument();
    });

    test('tells an empty list from a search without a result', () => {
        mocks.organizations.mockReturnValue(loaded([]));
        const {rerender} = open('/administration/customers');

        expect(screen.getByText('No customers yet')).toBeInTheDocument();
        mocks.organizations.mockReturnValue(loaded([trial, active]));
        rerender(pageAt('/administration/customers'));
        fireEvent.change(screen.getByPlaceholderText('Search for organizations or owners'), {target: {value: 'nobody'}});
        expect(screen.getByText('No customers found')).toBeInTheDocument();
    });

    test('says that the search leaves out the owners when they could not be loaded', () => {
        mocks.owners.mockReturnValue({data: undefined, isError: true});
        open('/administration/customers');
        fireEvent.change(screen.getByPlaceholderText('Search for organizations or owners'), {target: {value: 'sky'}});

        expect(screen.getByText(/finds organizations only/)).toBeInTheDocument();
        expect(screen.getByText('Skyline')).toBeInTheDocument();
    });

    test('activates with the billing that was agreed on, when that is not the one they asked for', async () => {
        open();
        fireEvent.click(screen.getByRole('button', {name: 'Activate Retro'}));
        fireEvent.mouseDown(screen.getByRole('combobox', {name: /Billing/}));
        fireEvent.click(screen.getByRole('option', {name: /Monthly/i}));
        fireEvent.click(within(screen.getByRole('dialog', {name: /Retro/})).getByRole('button', {name: 'Activate plan'}));

        expect(mocks.change.mutate.mock.calls[0]![0]).toMatchObject({change: {kind: 'activate', plan: 'pro', period: 'monthly'}});
    });

    test('declines a plan from its details', async () => {
        open('/administration/requests/Retro/plan');
        fireEvent.click(within(screen.getByRole('dialog', {name: /Retro/})).getByRole('button', {name: 'Decline'}));
        fireEvent.click(within(await screen.findByRole('dialog', {name: 'Decline the plan of Retro?'})).getByRole('button', {name: 'Decline'}));

        expect(mocks.change.mutate.mock.calls[0]![0]).toMatchObject({organization: trial, change: {kind: 'declinePlan'}});
    });

    test('shows that it is busy while an account is made, and does not make a second one', () => {
        mocks.approve.isPending = true;
        open('/administration/requests/r1/approve');
        const button = screen.getByRole('button', {name: 'Approving...'});

        expect(button).toBeDisabled();
        fireEvent.click(button);
        expect(mocks.approve.mutate).not.toHaveBeenCalled();
    });

    describe('on a phone, where lists are cards', () => {
        beforeEach(() => {
            const {matchMedia} = window;

            vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({...matchMedia(query), matches: query.includes('max-width')}));
        });

        afterEach(() => { vi.restoreAllMocks(); });

        test('opens a customer, who still waits for the welcome message', async () => {
            mocks.organizations.mockReturnValue(loaded([makeOrganization('Retro', {trialStartedAt: null})]));
            open('/administration/customers');

            expect(screen.getByText('Welcome email Pending')).toBeInTheDocument();
            fireEvent.click(screen.getAllByText('Retro').at(-1)!);
            expect(await screen.findByRole('dialog', {name: /Retro/})).toBeInTheDocument();
        });

        test('opens what a customer asks for', async () => {
            open();
            fireEvent.click(screen.getByText('Retro'));
            expect(within(await screen.findByRole('dialog', {name: /Retro/})).getByText('Can we pay once a year?')).toBeInTheDocument();
        });
    });

    test('a customer who asked for no plan gets the one the admin chooses', () => {
        mocks.organizations.mockReturnValue(loaded([makeOrganization('Retro')]));
        open('/administration/customers/Retro/details');
        fireEvent.click(screen.getByRole('button', {name: 'Activate plan'}));
        const dialog = within(screen.getByRole('dialog', {name: /^Activate|plan of Retro|Retro$/}));

        fireEvent.click(dialog.getByRole('button', {name: 'Activate plan'}));
        expect(mocks.change.mutate.mock.calls[0]![0]).toMatchObject({change: {kind: 'activate', plan: 'basic', period: 'monthly'}});
    });

    test('a trial that has not begun is extended by days, because it has no end yet', () => {
        mocks.organizations.mockReturnValue(loaded([makeOrganization('Retro', {trialStartedAt: null})]));
        open('/administration/customers/Retro/details');
        fireEvent.click(screen.getByRole('button', {name: 'Extend trial'}));

        expect(screen.getByText(/days from the first login$/)).toBeInTheDocument();
    });

    test('a plan request without a contact is answered at the email of the owner, and without either there is nothing to answer', () => {
        const {planContact: _planContact, ...withoutContact} = trial;

        mocks.organizations.mockReturnValue(loaded([withoutContact]));
        const {rerender} = open('/administration/requests/Retro/plan');

        expect(screen.getByRole('link', {name: 'Answer'}).getAttribute('href')).toContain('mila');
        mocks.owners.mockReturnValue(loaded([]));
        rerender(pageAt('/administration/requests/Retro/plan'));
        expect(screen.queryByRole('link', {name: 'Answer'})).not.toBeInTheDocument();
    });

    test('a customer is not deleted twice while the first try is still running', () => {
        mocks.change.isPending = true;
        open('/administration/customers');
        fireEvent.click(screen.getByRole('button', {name: 'Actions for Skyline'}));
        fireEvent.click(screen.getByRole('menuitem', {name: 'Delete'}));
        fireEvent.change(screen.getByRole('textbox', {name: /to confirm/}), {target: {value: 'Skyline'}});
        fireEvent.submit(screen.getByRole('textbox', {name: /to confirm/}));

        expect(screen.getByRole('button', {name: 'Deleting...'})).toBeDisabled();
        expect(mocks.change.mutate).not.toHaveBeenCalled();
    });
});
