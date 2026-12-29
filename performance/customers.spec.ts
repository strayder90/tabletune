import {test} from '@playwright/test';

import {openAdmin} from '../e2e/organization';
import {measureAdministration} from './administration';
import {seedCustomers} from './fixtures';
import {Stopwatch} from './page';

const count = Number(process.env.PERF_ORGS);

if (!Number.isInteger(count) || count < 2) throw new Error('PERF_ORGS has to name whole numbers');

test(`administration with ${count} customers`, async ({page}) => {
    const admin = await openAdmin();

    await seedCustomers(admin, count);
    await measureAdministration(page, await Stopwatch.on(page, `administration, ${count} customers: `), admin, count);
});
