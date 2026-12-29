import {arriveAtWork, expect, signIn, submitLogin, test} from './restaurant';

for (const device of ['desktop', 'phone']) {
    test.describe(device, () => {
        if (device === 'phone') test.use({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true});

        test('the owner can switch themes, reload and log out', async ({page, restaurant}) => {
            const button = (name: string) => page.getByRole('button', {name, exact: true});
            const open = () => button(device === 'phone' ? 'Menu' : 'Open navigation').click();
            const light = button('Switch to light mode');
            const dark = button('Switch to dark mode');
            const logout = button('Log Out');
            const body = page.locator('body');

            if (device === 'phone') {
                await page.goto('/');
                await submitLogin(page, restaurant.email, restaurant.password);
                await button('Choose Venue').tap();
                await arriveAtWork(page);
            } else {
                await signIn(page, restaurant);
            }

            await open();
            await expect(light).toBeInViewport();
            await expect(logout).toBeInViewport();
            await expect(logout).toHaveText('');
            await light.click();
            await expect(dark).toBeInViewport();
            await expect(body).toHaveCSS('background-color', 'rgb(245, 247, 252)');
            // Wait for the drawer to finish sliding before comparing the two centers.
            await expect.poll(async () => {
                const toggle = await dark.boundingBox();
                const drawer = await page.locator('.MuiDrawer-paper').boundingBox();

                if (!toggle || !drawer) return Infinity;
                return Math.abs(toggle.x + toggle.width / 2 - drawer.x - drawer.width / 2);
            }).toBeLessThan(2);

            await page.reload();
            await open();
            await expect(dark).toBeVisible();
            await button('Venues').click();
            await expect(button('Add Venue')).toBeVisible();
            await expect(body).toHaveCSS('background-color', 'rgb(245, 247, 252)');

            await page.goto('/dashboard');
            await open();
            await dark.click();
            await expect(light).toBeVisible();
            await expect(body).toHaveCSS('background-color', 'rgb(18, 22, 31)');
            await logout.click();
            await expect(button('Log In')).toBeVisible();
        });
    });
}
