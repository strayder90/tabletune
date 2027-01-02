/** The Overview with its real hooks, services and address. Only the database and the service for logins are doubles. */
import {act, fireEvent, screen, waitFor, within} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {createFakeFirestore, type FakeFirestore} from '@/testing/fakeFirestore';
import {openApp, savePerson, type OpenApp} from '@/testing/openApp';
import type {CustomerPayments, Organization, Payment} from '@/types/firestore';
import {summarizePayments} from '@/utils/paymentSummary';
import {daysAgo, makeOrganization, makePayment, makeRequest, makeSupportMessage} from '@modules/administration/__tests__/fixtures';
import {MOST_READ_UNASKED} from '@modules/administration/hooks/usePaymentSources';

const world = vi.hoisted(() => ({db: undefined as unknown, asked: [] as string[]}));
const db = () => world.db as FakeFirestore;
let app: OpenApp;

vi.mock('firebase/firestore', async (original) => {
    const sdk = (await import('@/testing/firestoreStandIn')).standIn(original, world) as Promise<Record<string, unknown>> | Record<string, unknown>;
    const library = await sdk;
    type Question = {collection?: string; path?: string; filters?: {kind: string}[]};
    const follow = library.onSnapshot as (question: Question, ...rest: unknown[]) => unknown;

    return {...library, onSnapshot: (question: Question, ...rest: unknown[]) => {
        const isOneOfMany = question.collection === 'payments' && question.filters?.some(({kind}) => kind === 'limit');

        world.asked.push(isOneOfMany ? 'summary of payments' : question.collection ?? question.path!);

        return follow(question, ...rest);
    }};
});

const save = (path: string, {id: _id, ...data}: {id: string}) => db().colleague.save(path, data);
const longAgo = {welcomeSentAt: daysAgo(60), createdAt: daysAgo(60), trialStartedAt: daysAgo(59)};

function addCustomer(name: string, changes: Partial<Organization> = {}, payments: Partial<Payment>[] = []): void {
    save(`organizations/${name}`, makeOrganization(name, {...longAgo, ...changes}));

    if (payments.length > 0) {
        db().colleague.save(`payments/${name}`, {organizationName: name, entries: payments.map((payment, index) => makePayment(`${name}-${index}`, payment))});
    }
}

/** What the app keeps up to date itself with every payment. */
const saveSummary = () => db().colleague.save('payments/~summary', {...summarizePayments(db().list('payments').filter(({entries}) => entries) as unknown as CustomerPayments[])});

const plan: Partial<Organization> = {status: 'active', plan: 'pro'};

/** The payments are asked for after the customers have arrived, so a first quiet moment can come too early. */
async function openOverview(path = '/administration/overview') {
    app = await openApp(path, {as: 'sam'});
    await waitFor(() => expect(document.querySelector('[aria-busy=true]')).toBeNull(), {timeout: 15_000});
    await app.settle();
}

const card = (label: string) => within(screen.getByRole('group', {name: 'Key numbers'})).getByRole('button', {name: new RegExp(`^${label}`)});
const part = (name: string) => within(screen.getByRole('region', {name}));
const where = () => app.location().pathname + app.location().search;

async function press(element: HTMLElement) {
    await act(async () => { fireEvent.click(element); });
    await app.settle();
}

beforeEach(() => {
    world.db = createFakeFirestore();
    savePerson(db(), 'sam', 'super_admin');
    db().colleague.save('users/sam', {organizationId: null, venueIds: []});
    world.asked.length = 0;
});

describe('with customers', () => {
    beforeEach(() => {
        addCustomer('Velvet Lounge', plan, [{amount: 149.5, paidAt: daysAgo(3), paidUntil: daysAgo(-5)}, {amount: 100, paidAt: daysAgo(40), paidUntil: daysAgo(10)}]);
        addCustomer('Maison Verde', {...plan, plan: 'enterprise'}, [{amount: 1499, months: 12, paidAt: daysAgo(200), paidUntil: daysAgo(-165)}]);
        addCustomer('Amber Yard', plan, [{amount: 49, paidAt: daysAgo(50), paidUntil: daysAgo(20)}]);
        addCustomer('Retro Club', {trialStartedAt: daysAgo(26), createdAt: daysAgo(27), requestedPlan: 'pro', planRequestedAt: daysAgo(1)});
        addCustomer('Pier Nine', {trialStartedAt: daysAgo(2), createdAt: daysAgo(3)});
        addCustomer('Casa Nova', {trialStartedAt: null, createdAt: daysAgo(1), welcomeSentAt: null});
        addCustomer('Blue Garden', {...plan, pausedAt: daysAgo(4)});
        save('registrationRequests/roma', makeRequest('roma', 'Cafe Roma'));
        save('supportMessages/m1', makeSupportMessage('m1', {text: 'The floor is empty'}));
        save('supportMessages/m2', makeSupportMessage('m2', {text: 'Already answered', status: 'done'}));
    });

    test('is where Administration begins, and every number is what the database holds', async () => {
        await openOverview('/administration');

        expect(where()).toBe('/administration/overview');
        expect(card('Paying customers')).toHaveAccessibleName('Paying customers: 2. of 3 on a plan now');
        expect(card('Active trials')).toHaveAccessibleName('Active trials: 2. 1 ending within 7 days');
        expect(card('Payments received')).toHaveAccessibleName('Payments received: €149.50. +0.3% vs prior 30 days');
        expect(card('Paused accounts')).toHaveAccessibleName('Paused accounts: 1. 1 in the last 30 days');
        expect(part('Needs attention').getAllByRole('link').map((link) => link.getAttribute('aria-label'))).toEqual([
            'New registrations: 1', 'Plan requests: 1', 'Welcome emails pending: 1', 'Trials ending soon: 1', 'New support messages: 1', 'Overdue payments: 1',
        ]);
        expect(part('Customer activity').getByText('Last 30 days: New organizations: 3, Trials started: 2.')).toBeInTheDocument();
        expect(part('Upcoming renewals').getAllByRole('row')).toHaveLength(2);
        expect(part('Upcoming renewals').getByRole('row', {name: /Velvet Lounge/})).toHaveTextContent(/Pro.*5 days/);
    });

    test('the summary gives the same numbers as all payments do, without reading them', async () => {
        await openOverview();
        const numbers = () => [
            ...within(screen.getByRole('group', {name: 'Key numbers'})).getAllByRole('button').map((button) => button.getAttribute('aria-label')),
            screen.getByRole('region', {name: 'Upcoming renewals'}).textContent, screen.getByRole('region', {name: 'Needs attention'}).textContent,
        ];
        const added = numbers();

        await app.close();
        world.asked.length = 0;
        saveSummary();
        await openOverview();

        expect(numbers()).toEqual(added);
        expect(world.asked).not.toContain('payments');
    });

    test('a payment that was saved without the summary counts all the same', async () => {
        saveSummary();
        await openOverview();
        expect(card('Payments received')).toHaveAccessibleName(/€149\.50\./);
        act(() => db().colleague.save('payments/Amber Yard', {organizationName: 'Amber Yard', entries: [makePayment('old app', {amount: 50, paidAt: daysAgo(0)})]}));
        await app.settle();

        await waitFor(() => expect(card('Payments received')).toHaveAccessibleName(/€199\.50\./));
    });

    test('the avatar opens the menu, so there is no second button for it', async () => {
        await openOverview();
        expect(screen.queryByRole('button', {name: 'Open navigation'})).not.toBeInTheDocument();
        await press(screen.getByRole('button', {name: /^Account of/}));

        expect(screen.getByRole('button', {name: /Log Out/i})).toBeInTheDocument();
    });

    test('asks for everything once, whatever the number of customers, and never for an owner', async () => {
        await openOverview();

        expect(world.asked.filter((place) => place !== 'users/sam').sort()).toEqual(['organizations', 'payments', 'registrationRequests', 'summary of payments', 'supportMessages']);
        expect(db().takeReads().filter((read) => read.startsWith('users') && read !== 'users/sam')).toEqual([]);
    });

    test.each([
        ['Paying customers', ['Maison Verde', 'Velvet Lounge']],
        ['Active trials', ['Pier Nine', 'Retro Club']],
        ['Paused accounts', ['Blue Garden']],
    ])('%s opens exactly the customers it counts', async (label, names) => {
        await openOverview();
        await press(card(label));

        const rows = screen.getAllByRole('row').slice(1);

        expect(rows.map((row) => within(row).getAllByRole('cell')[0]!.textContent).sort()).toEqual(names);
    });

    test('the period changes what happened in it, but not how things are now, and it stays when one comes back', async () => {
        await openOverview();
        await press(screen.getByRole('button', {name: 'Period: Last 30 days'}));
        await press(screen.getByRole('menuitem', {name: 'Last 90 days'}));

        expect(where()).toBe('/administration/overview?period=90d');
        expect(card('Payments received')).toHaveAccessibleName(/€298\.50\. €0 in prior 90 days/);
        expect(card('Paying customers')).toHaveAccessibleName(/: 2\./);
        expect(part('Customer activity').getByText(/^Last 90 days: New organizations: 7/)).toBeInTheDocument();

        await press(within(screen.getByRole('group', {name: /^Overview, requests/})).getByRole('button', {name: /^Customers/}));
        await press(within(screen.getByRole('group', {name: /^Overview, requests/})).getByRole('button', {name: 'Overview'}));
        expect(where()).toBe('/administration/overview?period=90d');
    });

    test('takes days of one\'s own, but none in the future', async () => {
        await openOverview();
        await press(screen.getByRole('button', {name: /^Period/}));
        await press(screen.getByRole('menuitem', {name: 'Custom range…'}));
        const dialog = within(screen.getByRole('dialog', {name: 'Custom range'}));
        const [from, to] = [daysAgo(210).slice(0, 10), daysAgo(190).slice(0, 10)];

        fireEvent.change(dialog.getByLabelText(/First day/), {target: {value: from}});
        fireEvent.change(dialog.getByLabelText(/Last day/), {target: {value: '2999-01-01'}});
        await press(dialog.getByRole('button', {name: 'Show'}));
        expect(dialog.getByText('The last day is in the future')).toBeInTheDocument();
        expect(where()).toBe('/administration/overview');

        fireEvent.change(dialog.getByLabelText(/Last day/), {target: {value: to}});
        await press(dialog.getByRole('button', {name: 'Show'}));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(where()).toBe(`/administration/overview?period=custom&from=${from}&to=${to}`);
        expect(card('Payments received')).toHaveAccessibleName(/€1,499\. €0 in prior 21 days/);
        expect(card('Paused accounts')).toHaveAccessibleName(/None in this period/);
    });

    test('shows each payment behind the number, also of somebody who was deleted since', async () => {
        db().colleague.save('payments/gone', {organizationName: 'Old Mill', entries: [makePayment('last', {amount: 20, paidAt: daysAgo(2)})]});
        await openOverview();
        await press(card('Payments received'));
        const dialog = within(screen.getByRole('dialog', {name: /Payments received/}));

        expect(dialog.getByText('Last 30 days · €169.50')).toBeInTheDocument();
        expect(dialog.getAllByRole('listitem').map((item) => item.textContent)).toEqual([expect.stringMatching(/Old Mill.*deleted customer.*€20/), expect.stringMatching(/Velvet Lounge.*€149\.50/)]);

        await press(dialog.getAllByRole('button', {name: /Close/}).at(-1)!);
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(where()).toBe('/administration/overview');
    });

    test('Review opens the customer over the Overview, where a new payment moves the numbers at once', async () => {
        await openOverview('/administration/overview?period=7d');
        await press(part('Upcoming renewals').getByRole('button', {name: 'Review Velvet Lounge'}));
        expect(where()).toBe('/administration/overview/customers/Velvet Lounge/details?period=7d');
        const details = within(screen.getByRole('dialog', {name: /Velvet Lounge/}));

        act(() => db().colleague.save('payments/Velvet Lounge', {entries: [makePayment('next', {amount: 300, paidAt: daysAgo(0), paidUntil: daysAgo(-60)})]}));
        await app.settle();
        await press(details.getAllByRole('button', {name: /Close/}).at(-1)!);
        expect(where()).toBe('/administration/overview?period=7d');
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(card('Payments received')).toHaveAccessibleName(/€300\./);
        expect(part('Upcoming renewals').getByText('No upcoming renewals')).toBeInTheDocument();
    });

    test('follows what others do, without a reload', async () => {
        await openOverview();
        act(() => {
            db().colleague.save('organizations/Pier Nine', {pausedAt: daysAgo(0)});
            save('registrationRequests/nova', makeRequest('nova', 'Nova'));
        });
        await app.settle();

        expect(card('Active trials')).toHaveAccessibleName(/: 1\./);
        expect(card('Paused accounts')).toHaveAccessibleName(/: 2\./);
        expect(part('Needs attention').getByRole('link', {name: 'New registrations: 2'})).toBeInTheDocument();
    });

    test.each([
        ['Plan requests', '/administration/requests?show=plans', () => expect(screen.getByRole('heading', {name: 'Chosen plans'})).toHaveFocus()],
        ['New support messages', '/administration/support?status=new', () => {
            expect(screen.getByText('The floor is empty')).toBeInTheDocument();
            expect(screen.queryByText('Already answered')).not.toBeInTheDocument();
        }],
        ['Overdue payments', '/administration/customers?access=active&payment=overdue', () => expect(screen.getAllByRole('row')).toHaveLength(2)],
    ])('the bell leads from every tab to %s', async (label, path, check) => {
        await openOverview('/administration/customers');
        await press(screen.getByRole('button', {name: 'Notifications, 6 open'}));
        await press(screen.getByRole('menuitem', {name: new RegExp(`^${label}`)}));

        expect(where()).toBe(path);
        check();
        await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    });

    test('all messages are one click away from the new ones', async () => {
        await openOverview('/administration/support?status=new');
        fireEvent.click(screen.getByTestId('CancelIcon'));
        await app.settle();

        expect(where()).toBe('/administration/support');
        expect(screen.getByText('Already answered')).toBeInTheDocument();
    });

    describe('the search above every tab', () => {
        const look = async (text: string) => {
            fireEvent.change(screen.getByRole('combobox', {name: 'Search customers'}), {target: {value: text}});
            await app.settle();
        };

        test('opens a customer without leaving the Overview', async () => {
            await openOverview();
            await look('pier');
            await press(screen.getByRole('option', {name: /Pier Nine/}));

            expect(where()).toBe('/administration/overview/customers/Pier Nine/details');
        });

        test('goes on among the owners, where the list finds them', async () => {
            savePerson(db(), 'Casa Nova', 'venue_owner');
            await openOverview();
            await look('casa nova@example');
            expect(screen.getByRole('option')).toHaveTextContent('No organization has this name');
            await press(screen.getByRole('option'));

            expect(where()).toBe('/administration/customers?search=casa+nova%40example');
            expect(screen.getByPlaceholderText('Search for organizations or owners')).toHaveValue('casa nova@example');
            expect(screen.getAllByRole('row')).toHaveLength(2);

            // What is typed there takes its place, also after a reload.
            fireEvent.change(screen.getByPlaceholderText('Search for organizations or owners'), {target: {value: 'Retro'}});
            await app.settle();
            expect(where()).toBe('/administration/customers');
            expect(screen.getByRole('row', {name: /Retro Club/})).toBeInTheDocument();
        });
    });

    describe('filters of the customers', () => {
        test('are named above the list, and go one by one or all at once', async () => {
            await openOverview('/administration/customers?access=active&payment=paid&renewingWithin=30');
            const filters = () => within(screen.getByRole('group', {name: 'Active filters'}));

            expect(screen.getAllByRole('row')).toHaveLength(2);
            await press(filters().getAllByTestId('CancelIcon')[1]!);
            expect(where()).toBe('/administration/customers?access=active&payment=paid');
            expect(screen.getAllByRole('row')).toHaveLength(3);

            await press(filters().getByRole('button', {name: 'Clear filters'}));
            expect(where()).toBe('/administration/customers');
            expect(screen.getAllByRole('row')).toHaveLength(8);
        });

        test('say so when nobody is left', async () => {
            await openOverview('/administration/customers?access=paused&trialEnding=7');

            expect(screen.getByText('Nobody matches these filters now.')).toBeInTheDocument();
        });
    });
});

describe('on a phone', () => {
    beforeEach(() => {
        const {matchMedia} = window;

        vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({...matchMedia(query), matches: query.includes('max-width')}));
        addCustomer('Velvet Lounge', plan, [{amount: 149, paidAt: daysAgo(3), paidUntil: daysAgo(-5)}]);
        addCustomer('Harbour', {...plan, plan: null}, [{amount: 149, paidAt: daysAgo(3), paidUntil: daysAgo(0)}, {amount: 1, paidAt: daysAgo(3), paidUntil: daysAgo(-0.0001)}]);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    test('renewals are rows of their own, and Review opens the customer', async () => {
        await openOverview();
        const renewals = part('Upcoming renewals');

        expect(renewals.queryByRole('table')).not.toBeInTheDocument();
        expect(renewals.getByText(/^Pro · /)).toBeInTheDocument();
        await press(renewals.getByRole('button', {name: 'Review Velvet Lounge'}));
        expect(where()).toBe('/administration/overview/customers/Velvet Lounge/details');
    });

    test('the search opens with the focus, and gives it back on Escape', async () => {
        await openOverview();
        await press(screen.getByRole('button', {name: 'Search customers'}));
        const field = screen.getByRole('combobox', {name: 'Search customers'});

        expect(field).toHaveFocus();
        fireEvent.change(field, {target: {value: 'vel'}});
        // First the suggestions go, then the text, then the field.
        fireEvent.keyDown(field, {key: 'Escape'});
        expect(field).toHaveValue('vel');
        fireEvent.keyDown(field, {key: 'Escape'});
        expect(field).toHaveValue('');
        fireEvent.keyDown(field, {key: 'Escape'});
        expect(screen.getByRole('button', {name: 'Search customers'})).toHaveFocus();
    });

    test.each([['velvet', /Velvet Lounge/, '/administration/overview/customers/Velvet Lounge/details'], ['olga', /among the owners/, '/administration/customers?search=olga']])(
        'the search for "%s" closes once something is chosen', async (text, option, path) => {
            await openOverview();
            await press(screen.getByRole('button', {name: 'Search customers'}));
            fireEvent.change(screen.getByRole('combobox', {name: 'Search customers'}), {target: {value: text}});
            await press(screen.getByRole('option', {name: option}));

            expect(where()).toBe(path);
            expect(screen.queryByRole('combobox', {name: 'Search customers'})).not.toBeInTheDocument();
        }
    );
});

test('without any customer everything says so, and nothing is broken', async () => {
    await openOverview();

    expect(card('Payments received')).toHaveAccessibleName('Payments received: €0. Same as prior 30 days');
    expect(card('Active trials')).toHaveAccessibleName('Active trials: 0. None ending within 7 days');
    expect(part('Needs attention').getByText('You’re all caught up')).toBeInTheDocument();
    expect(part('Upcoming renewals').getByText('No upcoming renewals')).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/NaN|Invalid|undefined|Infinity/);

    await press(screen.getByRole('button', {name: 'Notifications'}));
    expect(within(screen.getByRole('menu', {name: 'Notifications'})).getByText('You’re all caught up.')).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('menu', {name: 'Notifications'}), {key: 'Escape'});
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());

    await press(screen.getByRole('button', {name: /^Period/}));
    fireEvent.keyDown(screen.getByRole('menu'), {key: 'Escape'});
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());

    await press(card('Payments received'));
    expect(within(screen.getByRole('dialog')).getByText('No payments')).toBeInTheDocument();
});

test('with very many customers the payments wait until somebody asks for them', async () => {
    for (let index = 0; index <= MOST_READ_UNASKED; index += 1) addCustomer(`Group ${index}`, plan, [{amount: 10, paidAt: daysAgo(1), paidUntil: daysAgo(-5)}]);
    await openOverview();

    expect(world.asked).not.toContain('payments');
    expect(card('Paying customers')).toHaveAccessibleName('Paying customers: —. Load payments');
    expect(part('Upcoming renewals').getByText('Payments are not loaded yet')).toBeInTheDocument();
    expect(card('Paused accounts')).toHaveAccessibleName(/: 0\./);

    await press(card('Payments received'));
    expect(card('Payments received')).toHaveAccessibleName(/€1,010\./);
    expect(world.asked.filter((place) => place === 'payments')).toHaveLength(1);
    expect(part('Upcoming renewals').getAllByRole('row')).toHaveLength(6);
});

test('with very many customers and a summary the numbers are there at once, and only the window with each payment reads them all', async () => {
    for (let index = 0; index <= MOST_READ_UNASKED; index += 1) addCustomer(`Group ${index}`, plan, [{amount: 10, paidAt: daysAgo(1), paidUntil: daysAgo(-5)}]);
    saveSummary();
    await openOverview();

    expect(card('Payments received')).toHaveAccessibleName(/€1,010\./);
    expect(card('Paying customers')).toHaveAccessibleName(/: 101\./);
    expect(world.asked).not.toContain('payments');

    db().refuseReads('unavailable');
    await press(card('Payments received'));
    const dialog = within(screen.getByRole('dialog', {name: /Payments received/}));

    await waitFor(() => expect(dialog.getByRole('alert')).toBeInTheDocument(), {timeout: 15_000});
    expect(dialog.queryByText('No payments')).not.toBeInTheDocument();
    db().refuseReads(null);
    await press(dialog.getByRole('button', {name: 'Try again'}));
    await waitFor(() => expect(dialog.getByText('Last 30 days · €1,010')).toBeInTheDocument());
});

describe('when something cannot be loaded', () => {
    beforeEach(() => {
        addCustomer('Velvet Lounge', plan, [{amount: 149, paidAt: daysAgo(3), paidUntil: daysAgo(-5)}]);
        addCustomer('Pier Nine', {trialStartedAt: daysAgo(2)});
    });

    test('missing payments are not zero, the rest goes on, and a retry brings them back', async () => {
        db().refuseAll('unavailable', 'payments');
        await openOverview();
        await waitFor(() => expect(card('Payments received')).toHaveAccessibleName('Payments received: Not loaded. Try again'), {timeout: 15_000});

        expect(card('Paying customers')).toHaveAccessibleName('Paying customers: Not loaded. Try again');
        expect(card('Active trials')).toHaveAccessibleName(/: 1\./);
        expect(part('Upcoming renewals').getByRole('alert')).toBeInTheDocument();

        db().refuseReads(null);
        await press(card('Payments received'));
        await waitFor(() => expect(card('Payments received')).toHaveAccessibleName(/€149\./));
        expect(part('Upcoming renewals').getByRole('button', {name: 'Review Velvet Lounge'})).toBeInTheDocument();
    });

    test('without the customers no number is made up, and "all caught up" is not claimed', async () => {
        db().refuseAll('unavailable', 'organizations');
        await openOverview();
        await waitFor(() => expect(card('Active trials')).toHaveAccessibleName('Active trials: Not loaded. Try again'), {timeout: 15_000});

        for (const label of ['Paying customers', 'Payments received', 'Paused accounts']) expect(card(label)).toHaveAccessibleName(/Not loaded/);
        expect(screen.queryByText('You’re all caught up')).not.toBeInTheDocument();
        expect(part('Customer activity').getByRole('alert')).toBeInTheDocument();

        db().refuseReads(null);
        await press(part('Needs attention').getAllByRole('button', {name: 'Try again'})[0]!);
        await waitFor(() => expect(card('Active trials')).toHaveAccessibleName(/: 1\./));
    });

    test('support messages that could not be counted are named, and counted after a retry', async () => {
        save('supportMessages/m1', makeSupportMessage('m1'));
        db().refuseAll('unavailable', 'supportMessages');
        await openOverview();
        await waitFor(() => expect(part('Needs attention').getByRole('alert')).toBeInTheDocument(), {timeout: 15_000});

        db().refuseReads(null);
        await press(part('Needs attention').getByRole('button', {name: 'Try again'}));
        await waitFor(() => expect(part('Needs attention').getByRole('link', {name: 'New support messages: 1'})).toBeInTheDocument());
        expect(part('Needs attention').queryByRole('alert')).not.toBeInTheDocument();
    });

    test('a list that is about payments waits for them instead of being empty', async () => {
        db().refuseAll('unavailable', 'payments');
        await openOverview('/administration/customers?payment=overdue');
        await waitFor(() => expect(screen.getByRole('button', {name: /Retry|Try again/})).toBeInTheDocument(), {timeout: 15_000});
        expect(screen.queryByText(/Nobody matches/)).not.toBeInTheDocument();

        db().refuseReads(null);
        await press(screen.getByRole('button', {name: /Retry|Try again/}));
        await waitFor(() => expect(screen.getByText('Nobody matches these filters now.')).toBeInTheDocument());
    });
});

test('an owner sees nothing of it, and nothing is asked for them', async () => {
    savePerson(db(), 'olga', 'venue_owner');
    addCustomer('org', {name: 'Group', slug: 'group', ownerId: 'olga', ...plan});
    app = await openApp('/administration/overview', {as: 'olga'});

    expect(app.location().pathname).not.toMatch(/administration/);
    expect(screen.queryByText('Payments received')).not.toBeInTheDocument();
    expect(world.asked.filter((place) => ['organizations', 'payments', 'registrationRequests'].includes(place))).toEqual([]);
});
