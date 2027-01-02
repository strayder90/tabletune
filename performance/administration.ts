import type {Page} from '@playwright/test';

import type {Admin} from '../e2e/organization';
import type {Stopwatch} from './page';

const repeats = 5;

/** The pages of the one who runs TableTune. `count` customers called "Bench 0" and up have to be there. */
export async function measureAdministration(page: Page, watch: Stopwatch, admin: Admin, count: number): Promise<void> {
    const table = 'tbody tr';
    const last = 'Bench ' + (count - 1);
    const numbers = '[aria-label="Key numbers"] button:not(:disabled)';
    const overview = [{css: numbers, atLeast: 4}, {css: '.MuiChartsSurface-root'}, {css: 'a', text: '^New registrations1$'}];

    page.setDefaultTimeout(60_000);
    await admin.requestAccount('Pending restaurant');
    await page.setViewportSize({width: 1440, height: 900});
    await page.goto('/');
    await page.getByRole('textbox', {name: 'Email Address'}).fill(admin.email);
    await page.getByRole('textbox', {name: 'Password'}).fill(admin.password);
    await page.getByRole('button', {name: 'Log In'}).click();
    await watch.wait([{path: '/administration/overview'}, ...overview]);

    for (let i = 0; i < repeats; i++) {
        const isOpen = await watch.open('open overview', '/administration/overview', overview)
            && await watch.open('open requests', '/administration/requests', [{settled: true}, {css: '*', text: '^Pending restaurant'}])
            && await watch.open('open customers', '/administration/customers', [{settled: true}, {css: table, text: 'Bench'}, {css: table, text: 'Alex Owner'}]);

        // One failure is a result; five would only take five times as long.
        if (!isOpen) break;

        await page.getByPlaceholder('Search for organizations or owners').focus();
        await watch.act('search a customer', 'search', () => page.keyboard.insertText(last), [{css: table, text: last}, {css: table, text: `^(?![^]*${last})`, gone: true}]);
        await watch.act('open a customer', 'modal', () => page.locator(table).first().click(), [{css: '[role=dialog]', text: last}]);
        await page.goto('/administration/overview');
        await watch.wait(overview);
        // The one window that needs each payment of everybody.
        await watch.act('list all payments', 'operation', () => page.locator(numbers).filter({hasText: 'Payments received'}).click(), [{css: '[role=dialog] li', atLeast: 1}], true);
    }
}
