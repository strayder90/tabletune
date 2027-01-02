import {test as base, expect, type BrowserContext, type Locator, type Page} from '@playwright/test';

import {getPasswordResetCode, openAdmin, openRestaurant, VENUE, type Account, type Admin, type Restaurant} from './organization';

/** Fonts from the internet can hold up a page for minutes, and nothing here may ever reach a live service. */
const stayOnThisMachine = (context: BrowserContext) =>
    context.route(/^https?:\/\/(?!([^/]+\.)?localhost[:/]|127\.0\.0\.1[:/])/, (route) => route.abort());

export const test = base.extend<{restaurant: Restaurant; competitor: Restaurant; newcomer: Restaurant; admin: Admin; secondDevice: Page}>({
    context: async ({context}, provide) => {
        await stayOnThisMachine(context);
        await provide(context);
    },
    // eslint-disable-next-line no-empty-pattern -- Playwright reads from this pattern which other fixtures are needed.
    restaurant: async ({}, provide) => {
        const restaurant = await openRestaurant();

        await provide(restaurant);
        await restaurant.close();
    },
    /** Another customer of TableTune. Nothing of theirs may ever show up in the restaurant under test. */
    // eslint-disable-next-line no-empty-pattern -- See above.
    competitor: async ({}, provide) => {
        const competitor = await openRestaurant();

        await provide(competitor);
        await competitor.close();
    },
    /** An owner who has just been approved and has nothing yet. */
    // eslint-disable-next-line no-empty-pattern -- See above.
    newcomer: async ({}, provide) => {
        const newcomer = await openRestaurant({isNew: true});

        await provide(newcomer);
        await newcomer.close();
    },
    /** The one who runs TableTune. Other tests run at the same time, so look for your own organizations by name. */
    // eslint-disable-next-line no-empty-pattern -- See above.
    admin: async ({}, provide) => {
        const admin = await openAdmin();

        await provide(admin);
        await admin.close();
    },
    /** For somebody else who works at the same time. */
    secondDevice: async ({browser}, provide) => {
        const context = await browser.newContext();

        await stayOnThisMachine(context);
        await provide(await context.newPage());
        await context.close();
    },
});

export {expect};
export type {Restaurant};

export async function submitLogin(page: Page, email: string, password: string): Promise<void> {
    await page.getByRole('textbox', {name: 'Email Address'}).fill(email);
    await page.getByRole('textbox', {name: 'Password'}).fill(password);
    await page.getByRole('button', {name: 'Log In'}).click();
}

/**
 * Waits for the dashboard, and until the browser has saved the login and the venue: the one with this id, or any. The app does
 * that a few milliseconds later. Nobody is that quick, but a test that opens its next page at once would have to log in again.
 */
export async function arriveAtWork(page: Page, venueId?: string): Promise<void> {
    await page.waitForURL('**/dashboard');
    await page.waitForFunction((expected) => {
        const saved = (key: string) => JSON.parse(localStorage.getItem(`persist:${key}`) ?? '{}') as Record<string, string | undefined>;
        const venue = saved('venue').selectedVenueId ?? 'null';

        return saved('authentication').isAuthenticated === 'true' && (expected ? venue.includes(expected) : venue !== 'null');
    }, venueId);
}

/** An owner or team member picks the venue to work on once per browser. */
export async function chooseVenue(page: Page, name = VENUE): Promise<void> {
    await page.getByRole('cell', {name}).click();
    await arriveAtWork(page);
}

export async function signIn(page: Page, {email, password}: Account, venue = VENUE): Promise<void> {
    await page.goto('/');
    await submitLogin(page, email, password);
    await chooseVenue(page, venue);
}

/** Team members go straight to work: their venue comes from their profile. */
export async function signInMember(page: Page, {email, password}: Account): Promise<void> {
    await page.goto('/');
    await submitLogin(page, email, password);
    await arriveAtWork(page);
}

/** Opens the link of the last email to this address, and chooses a password there. `flow` is what the email was for. */
export async function choosePasswordFromEmail(page: Page, email: string, password: string, flow: 'onboarding' | 'recovery' = 'onboarding'): Promise<void> {
    const isFirst = flow === 'onboarding';

    await page.goto('/');
    const continueUrl = new URL(isFirst ? '/welcome?flow=onboarding' : '/?flow=recovery', page.url()).href;

    await page.goto('/auth/action?' + new URLSearchParams({mode: 'resetPassword', oobCode: await getPasswordResetCode(email), continueUrl}));
    await expect(page.getByRole('heading', {name: isFirst ? 'Create your password' : 'Reset your password'})).toBeVisible();
    await page.getByLabel(/^New password/i).fill(password);
    await page.getByLabel(/^Confirm password/i).fill(password);
    await page.getByRole('button', {name: isFirst ? 'Create password' : 'Reset password', exact: true}).click();
    await expect(page.getByText(isFirst ? 'Your password is ready!' : 'Password successfully reset!')).toBeVisible();
    await page.getByText('Continue to login', {exact: true}).click();
}

/** Fills in the form for a new colleague, called Nora Newcomer. */
export async function fillInColleague(form: Locator, email: string, {role = 'Hostess', venue = VENUE} = {}): Promise<void> {
    await form.getByRole('textbox', {name: 'First Name'}).fill('Nora');
    await form.getByRole('textbox', {name: 'Last Name'}).fill('Newcomer');
    await form.getByRole('textbox', {name: 'Email address'}).fill(email);
    await form.getByRole('combobox', {name: 'Role'}).click();
    await form.page().getByRole('option', {name: role, exact: true}).click();
    await form.getByRole('button', {name: /^Venues/}).click();
    await form.getByRole('checkbox', {name: venue}).click();
}

export async function openMenu(page: Page): Promise<void> {
    await page.getByRole('button', {name: 'Open navigation'}).click();
    await expect(page.getByRole('button', {name: 'Close menu'})).toBeVisible();
}

/** The pages the menu offers, by the last part of their address. */
export async function menuEntries(page: Page): Promise<string[]> {
    const closedSections = page.getByRole('button', {name: /^Toggle .* section$/, expanded: false});

    await openMenu(page);

    while (await closedSections.count()) await closedSections.first().click();
    const links = await page.getByTestId(/-nav-link$/).all();

    return Promise.all(links.map(async (link) => (await link.getAttribute('data-testid'))!.replace('-nav-link', '')));
}

/** Konva stacks several canvases in this frame. */
export const floorPlan = (page: Page) => page.locator('.konvajs-content');

/** Clicks the first table, which stands in the middle of the room; a floor is always shown centred. */
export async function clickTheTable(page: Page, outcome: Locator): Promise<void> {
    let isRepeat = false;

    // The floor may still be finding its size when it first appears.
    await expect(async () => {
        // The last click may have worked after all, only slowly. What it opened now covers the floor.
        if (isRepeat && await outcome.isVisible()) return;

        isRepeat = true;
        await floorPlan(page).click({timeout: 2_000});
        await expect(outcome).toBeVisible({timeout: 2_000});
    }).toPass({timeout: 20_000});
}

export const openTheTable = (page: Page) => clickTheTable(page, page.getByRole('dialog'));

export async function fillInGuest(form: Locator, firstName: string): Promise<void> {
    await form.getByRole('textbox', {name: 'First Name'}).fill(firstName);
    await form.getByRole('textbox', {name: 'Last Name'}).fill('Guest');
}
