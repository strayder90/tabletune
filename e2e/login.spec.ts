import {chooseVenue, expect, submitLogin, test} from './restaurant';

test('only the right password lets the owner in, and a reload does not ask again', async ({page, restaurant}) => {
    await page.goto('/operations/reservations');
    await submitLogin(page, restaurant.email, 'not the password');
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByRole('button', {name: 'Log In'})).toBeVisible();

    await submitLogin(page, restaurant.email, restaurant.password);
    await chooseVenue(page);
    await page.goto('/operations/reservations');
    await expect(page.getByRole('heading', {name: 'Reservations'})).toBeVisible();
    await expect(page).toHaveURL(/\/operations\/reservations/);
});
