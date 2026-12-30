import {appendFileSync} from 'node:fs';
import {cpus, freemem} from 'node:os';

import {expect, test, vi} from 'vitest';

import {isPermissionDeniedError} from '@/services/errors';
import {getServiceReservations} from '@/services/reservations';

import {chooseTarget, confirmKey} from './target';
import {record} from './record';
import {changeEveryVenue, countBookings, Person, seedWorkplaces, storedBookings, type Workplace} from './workday';

vi.mock('@/firebase/firebase', async () => (await import('./clients')).firebaseOfCurrentPerson);
vi.mock('firebase/firestore', async (original) => (await import('./clients')).countTransactions(await original()));

/**
 * People of many restaurants and clubs at work at the same time, in growing numbers, until this computer cannot carry more.
 * With the emulators that says where the emulators end, not Firebase: they go through every open list for every change, one
 * after another. So the same is done again by people who only save, which shows whether anything is lost or mixed up in a larger crowd.
 */
const HAS_LISTS = process.env.PERF_PART !== 'workday-saving';
const target = chooseTarget(process.env);
const {isLocal, machine} = target;
const steps = (process.env.PERF_PEOPLE || '10,50,100,250,500,1000,2500,5000,10000').split(',').map(Number);
const SECONDS = Number(process.env.PERF_SECONDS || 30);
/** Everybody changes something every five minutes. Small teams are watched more closely, or there would be nothing to measure. */
const SECONDS_BETWEEN_CHANGES = 300;
const LEAST_PER_SECOND = 2;
/** How many log in and open their lists at once. */
const ARRIVING = 10;
const LIMIT_MS = 30_000;
/** More failures than this, and a larger number of people would only fail more. */
const WORST_SHARE = 0.05;
/** A computer that runs out of memory takes the rest of the work on it down as well. */
const LEAST_FREE_MIB = 2_000;

if (steps.some((people) => !Number.isInteger(people) || people < 2)) throw new Error('PERF_PEOPLE has to be a list of whole numbers');

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const sum = (people: readonly Person[], value: (person: Person) => number) => people.reduce((total, person) => total + value(person), 0);

async function timed(name: string, action: () => Promise<unknown>, diagnostics?: () => Record<string, number>): Promise<boolean> {
    const start = performance.now();

    try {
        await action();
        record({name, metric: 'operation', value: performance.now() - start, ...(diagnostics && {diagnostics: diagnostics()})});

        return true;
    } catch (error) {
        record({name, metric: 'operation', error: /time|deadline/i.test(String(error)) ? 'timeout' : 'failure', reason: String(error).slice(0, 200)});

        return false;
    }
}

const inTime = <T>(answer: Promise<T>) => {
    let timer: ReturnType<typeof setTimeout>;

    return Promise.race([answer, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('Not in time')), LIMIT_MS); })])
        .finally(() => clearTimeout(timer));
};

function processorTime(): {busy: number; all: number} {
    return cpus().reduce(({busy, all}, {times}) => {
        const total = Object.values(times).reduce((a, b) => a + b, 0);

        return {busy: busy + total - times.idle, all: all + total};
    }, {busy: 0, all: 0});
}

/** Comes to work: logs in and opens the lists. Some at a time, as in reality. */
async function arrive(title: string, accounts: Awaited<ReturnType<typeof seedWorkplaces>>): Promise<Person[]> {
    const here: Person[] = [];
    const queue = [...accounts];

    await Promise.all(Array.from({length: ARRIVING}, async () => {
        for (let account = queue.shift(); account; account = queue.shift()) {
            const mine = account;
            let person: Person | undefined;

            if (!await timed(title + 'log in', async () => { person = await inTime(Person.logIn(mine)); })) continue;
            if (await timed(title + (HAS_LISTS ? 'open the lists of today' : 'read their own profile'), () => inTime(person!.open(HAS_LISTS)))) here.push(person!);
            else await person!.close();
        }
    }));

    return here;
}

/** One change of one person, until it is saved and until a colleague of the same venue has it. */
async function change(title: string, person: Person, colleague: Person | undefined): Promise<boolean> {
    const {step, isIt, save} = person.next();
    const {promise: seen, resolve} = Promise.withResolvers<number>();
    const start = performance.now();
    const wish = {isIt, seen: () => resolve(performance.now() - start)};

    person.isBusy = true;
    person.client.work.attempts = person.client.work.reads = 0;
    colleague?.wishes.add(wish);

    try {
        if (!await timed(title + step, () => inTime(save()), () => ({...person.client.work}))) return false;
        if (!colleague) return true;
        const name = title + 'a colleague sees it';

        // A change that was not saved cannot be seen, so this is only asked after one that was.
        return await inTime(seen).then((value) => {
            record({name, metric: 'operation', value});

            return true;
        }, () => {
            record({name, metric: 'operation', error: 'timeout', reason: 'Not seen in time'});

            return false;
        });
    } finally {
        colleague?.wishes.delete(wish);
        person.isBusy = false;
    }
}

async function work(title: string, people: readonly Person[]) {
    const perSecond = Math.max(LEAST_PER_SECOND, people.length / SECONDS_BETWEEN_CHANGES);
    const planned = Math.round(perSecond * SECONDS);
    const changes: Promise<boolean>[] = [];
    let retries = 0;
    const start = performance.now();

    for (let i = 0; i < planned; i++) {
        await wait(start + i * 1_000 / perSecond - performance.now());
        // A step that is not a multiple of the others, so that all venues have their turn.
        const person = Array.from({length: people.length}, (_, skip) => people[(i * 7 + skip) % people.length]!).find(({isBusy}) => !isBusy);

        if (!person) continue;
        const colleague = !HAS_LISTS ? undefined : people.find((other) => other !== person && other.account.venue.venueId === person.account.venue.venueId);

        changes.push(change(title, person, colleague).then((isDone) => {
            retries += Math.max(0, person.client.work.attempts - 1);

            return isDone;
        }));
    }
    const done = await Promise.all(changes);

    // What nobody was free for counts as failed: the work was there, and it was not done.
    return {planned, failed: planned - done.filter(Boolean).length, retries, perSecond: Number((done.filter(Boolean).length / (performance.now() - start) * 1_000).toFixed(1))};
}

/** Everybody loses the connection, somebody else changes a booking meanwhile, and all come back in the same moment. */
async function reconnect(title: string, people: readonly Person[], venues: readonly Workplace[]): Promise<number> {
    const notes = 'Changed while they were away ' + people.length;

    await Promise.all(people.map(({client}) => client.goOffline()));
    await changeEveryVenue(venues, notes);
    const back = await Promise.all(people.map((person) => {
        const {promise, resolve} = Promise.withResolvers<void>();
        const wish = {isIt: (booking: {id: string; notes: string}) => booking.id.endsWith('-r0') && booking.notes === notes, seen: resolve};

        person.wishes.add(wish);

        return timed(title + 'back online, with what changed meanwhile', async () => {
            await person.client.goOnline();
            await inTime(promise);
        }).finally(() => person.wishes.delete(wish));
    }));

    await Promise.all(people.map(({client}) => timed(title + 'renew the login', () => inTime(client.renewLogin()))));

    return back.filter((isBack) => !isBack).length;
}

/** Compares what everybody did and sees with what is stored. */
async function audit(people: readonly Person[], venues: readonly Workplace[]) {
    const stored = await storedBookings(venues);
    let lost = 0;
    let late = 0;
    let twice = 0;
    let outdated = 0;

    for (const person of people) {
        const theirs = stored.get(person.account.venue.organizationId)!;

        for (const {notes, status, late: lateStatus} of person.expected()) {
            const found = theirs.filter((booking) => booking.notes === notes);

            if (!found.some((booking) => booking.status === status)) {
                if (found.some((booking) => booking.status === lateStatus)) late++;
                else lost++;
            }
            if (found.length > 1) twice++;
        }
        const screen = new Map(person.bookings.map((booking) => [booking.id, `${booking.status} ${booking.notes} ${booking.guestsCount} ${booking.tableId}`]));

        if (HAS_LISTS && (screen.size !== theirs.length || theirs.some((booking) => screen.get(booking.id) !== `${booking.status} ${booking.notes} ${booking.guestsCount} ${booking.tableId}`))) outdated++;
    }

    return {lost, late, twice, outdated};
}

test('more and more people at work', async () => {
    await confirmKey(target);
    let people: Person[] = [];
    let wrong = 0;

    try {
        for (const [index, goal] of steps.entries()) {
            const title = `${goal} people ${HAS_LISTS ? 'at work' : 'who only save'}: `;
            const accounts = await seedWorkplaces(index ? steps[index - 1]! : 0, goal - (index ? steps[index - 1]! : 0));
            const processor = processorTime();
            const receivedBefore = sum(people, ({received}) => received);

            people = [...people, ...await arrive(title, accounts)];
            const missing = goal - people.length;
            const venues = [...new Map(people.map(({account: {venue}}) => [venue.organizationId, venue])).values()];
            const opened = sum(people, ({received}) => received) - receivedBefore;
            const {planned, failed, retries, perSecond} = await work(title, people);
            const updates = sum(people, ({received}) => received) - receivedBefore - opened;
            const notBack = HAS_LISTS ? await reconnect(title, people, venues) : 0;

            // The last changes are still on their way to the other screens.
            await wait(3_000);
            const {lost, late, twice, outdated} = await audit(people, venues);
            const leaked = sum(people, (person) => person.leaked);
            // Somebody who asks for the bookings of another organization on purpose.
            const strangers = venues.length < 2 ? [] : await Promise.allSettled(people.slice(0, 10).map(({client, account}) => {
                const other = venues.find(({organizationId}) => organizationId !== account.venue.organizationId)!;

                return client.as(() => getServiceReservations(other.organizationId, other.venueId, '2000-01-01', '2100-01-01'));
            }));
            const letIn = strangers.filter((answer) => answer.status === 'fulfilled' || !isPermissionDeniedError(answer.reason)).length;
            const {busy, all} = processorTime();

            wrong += lost + twice + leaked + letIn;
            const step = {
                people: goal, withLists: Number(HAS_LISTS), organizations: venues.length, bookings: countBookings(venues), notLoggedIn: missing, lists: sum(people, ({listeners}) => listeners), brokenLists: sum(people, (person) => person.lost.length),
                changes: planned, failed, savedPerSecond: perSecond, retries, lost, late, twice, outdatedScreens: outdated, notBackOnline: notBack, seenByStrangers: leaked + letIn,
                documentsOnOpening: opened, documentsWhileWorking: updates, memoryMiB: Math.round(process.memoryUsage().rss / 1_048_576), freeMiB: Math.round(freemem() / 1_048_576),
                processorPercent: Math.round((busy - processor.busy) / (all - processor.all) * 100),
            };

            appendFileSync(`.performance/${process.env.PERF_RUN}/steps.jsonl`, JSON.stringify({part: process.env.PERF_PART, ...(isLocal ? {} : {machine}), ...step}) + '\n');
            process.stdout.write(`  ${JSON.stringify(step)}\n`);

            if (missing > goal * WORST_SHARE || failed > planned * WORST_SHARE || notBack > goal * WORST_SHARE) {
                process.stdout.write(`  Stopped at ${goal} people: too much failed for a larger number to say anything\n`);
                break;
            }
            // Every person needs about as much again as those before.
            if (index + 1 < steps.length && step.freeMiB - step.memoryMiB * (steps[index + 1]! / goal - 1) < LEAST_FREE_MIB) {
                process.stdout.write(`  Stopped at ${goal} people: this computer has not enough memory for ${steps[index + 1]}\n`);
                break;
            }
        }
    } finally {
        await Promise.allSettled(people.map((person) => person.close()));
    }

    // Slow is a result. Wrong is an error, however many people there are.
    expect(wrong).toBe(0);
}, 6 * 3_600_000);
