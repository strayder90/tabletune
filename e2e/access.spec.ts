import {arriveAtWork, chooseVenue, expect, openMenu, signInMember, submitLogin, test} from './restaurant';

test('a link opened while signed out leads through the login to the page it points at', async ({page, restaurant}) => {
    const member = await restaurant.addMember({kind: 'manager'});

    await page.goto('/admin/staff');
    await submitLogin(page, member.email, member.password);
    await expect(page.getByRole('heading', {name: 'Users'})).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/staff$/);
});

test('logging out ends the session, also for the back button and for saved links', async ({page, restaurant}) => {
    await signInMember(page, await restaurant.addMember({kind: 'manager'}));
    await page.goto('/admin/staff');
    await expect(page.getByRole('row', {name: /Olga Owner/})).toBeVisible();

    await openMenu(page);
    await page.getByRole('button', {name: 'Log Out'}).click();
    await expect(page.getByRole('button', {name: 'Log In'})).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('button', {name: 'Log In'})).toBeVisible();
    await page.goto('/admin/staff');
    await expect(page.getByRole('button', {name: 'Log In'})).toBeVisible();
    await expect(page.getByText('Olga Owner')).toHaveCount(0);
});

test('the next person to log in on a shared device gets their own access and venue', async ({page, restaurant, competitor}) => {
    await competitor.book('Bob Rival');
    const hostess = await restaurant.addMember({kind: 'hostess'});

    await page.goto('/');
    await submitLogin(page, competitor.email, competitor.password);
    await chooseVenue(page);
    await page.goto('/operations/reservations?mode=restaurant');
    await expect(page.getByRole('row', {name: /Bob Rival/})).toBeVisible();
    await openMenu(page);
    await page.getByRole('button', {name: 'Log Out'}).click();
    await submitLogin(page, hostess.email, hostess.password);
    await arriveAtWork(page);

    await page.goto('/operations/reservations?mode=restaurant');
    await expect(page.getByText('No reservations found')).toBeVisible();
    await expect(page.getByText('Bob Rival')).toHaveCount(0);
    await page.goto('/admin/roles');
    await expect(page.getByRole('heading', {name: 'No access'})).toBeVisible();
});

test('somebody whose account is turned off is told so and sees nothing', async ({page, restaurant}) => {
    await restaurant.book('Ada Guest');
    const former = await restaurant.addMember({kind: 'manager', isActive: false});

    await page.goto('/');
    await submitLogin(page, former.email, former.password);
    await expect(page.getByRole('heading', {name: 'Your account is turned off'})).toBeVisible();

    for (const path of ['/operations/reservations', '/venues', '/admin/staff']) {
        await page.goto(path);
        await expect(page.getByRole('heading', {name: 'Your account is turned off'})).toBeVisible();
    }
    await page.getByRole('button', {name: 'Log Out'}).click();
    await expect(page.getByRole('button', {name: 'Log In'})).toBeVisible();
});
