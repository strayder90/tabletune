import {expect, test, vi} from 'vitest';

import {getEventsByVenue} from '@/services/events';
import {getGuestsByIds, getGuestsByOrganization} from '@/services/guests';
import {getReservationsByVenue, getScheduleReservations} from '@/services/reservations';
import {getTablesByFloorMap} from '@/services/tables';
import {getUsersByOrganization} from '@/services/users';

import {connect} from './clients';
import {seed, sizes, type Size} from './fixtures';
import {record} from './record';

vi.mock('@/firebase/firebase', async () => (await import('./clients')).firebaseOfCurrentPerson);

const size = process.env.PERF_SIZE as Size;
const samples = Number(process.env.PERF_SAMPLES || 20);

/** Only the database and the way to it: no browser, no React. */
test('what the pages ask the database, ' + size, async () => {
    const r = await seed(size);
    const owner = await connect(r);
    const {organizationId: org, venueId, floorId, today} = r;
    const guestIds = (count: number) => Array.from({length: count}, (_, i) => `${org}-g${i}`);
    const reads: Record<string, () => Promise<unknown[]>> = {
        'reservations of today': () => getScheduleReservations(org, venueId, today, today),
        'event bookings for a report': () => getReservationsByVenue(venueId, org, {start: today, end: today}),
        'tables of a floor': () => getTablesByFloorMap(venueId, floorId),
        'events of a venue': () => getEventsByVenue(venueId, org),
        'users': () => getUsersByOrganization(org),
        '5 guests by id': () => getGuestsByIds(org, guestIds(5)),
        '30 guests by id': () => getGuestsByIds(org, guestIds(30)),
        'whole guest book': () => getGuestsByOrganization(org),
    };

    try {
        for (const [name, read] of Object.entries(reads)) {
            const isLarge = name === 'whole guest book' && sizes[size].guests > 5_000;

            // The first read also opens the connection.
            for (let i = 0; i <= (isLarge ? 3 : samples); i++) {
                const start = performance.now();

                try {
                    const documents = await owner.as(read);
                    const value = performance.now() - start;

                    expect(documents.length).toBeGreaterThan(0);
                    if (i) record({name: `database ${size} ${name}`, metric: 'operation', value, diagnostics: {docs: documents.length}});
                } catch (error) {
                    record({name: `database ${size} ${name}`, metric: 'operation', error: /in time/.test(String(error)) ? 'timeout' : 'failure', reason: String(error)});
                    break;
                }
            }
        }
    } finally {
        await owner.close();
    }
});
