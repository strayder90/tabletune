import {expect, signIn, test} from './restaurant';

// My test to practice playwright

test('the owner can open the reservations page', async ({page, restaurant}) => {
    await signIn(page, restaurant);
    await page.goto('/operations/reservations');
    await expect(page.getByRole('heading', {name: 'Reservations'})).toBeVisible();
});