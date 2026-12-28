import {expect, signInMember, submitLogin, test} from './restaurant';

test('what a hostess writes on a phone reaches the admin at once, who answers and closes it', async ({page, secondDevice: office, restaurant, admin}) => {
    const hostess = await restaurant.addMember({kind: 'hostess'});
    const text = `A sound for new reservations ${hostess.id}`;

    await office.goto('/');
    await submitLogin(office, admin.email, admin.password);
    await office.waitForURL('**/administration/requests');
    await office.getByRole('button', {name: /^Support/}).click();
    await expect(office).toHaveURL(/\/administration\/support$/);

    await page.setViewportSize({width: 390, height: 844});
    await signInMember(page, hostess);
    await page.goto('/operations/reservations');
    await page.getByRole('button', {name: 'Menu', exact: true}).click();
    await page.getByRole('button', {name: 'Contact Support'}).click();
    await page.getByRole('link', {name: 'Send a message'}).click();

    const form = page.getByRole('dialog', {name: 'Send a message'});

    await form.getByRole('radio', {name: 'Idea'}).check();
    await form.getByRole('textbox', {name: 'What is your idea?'}).fill(text);
    await form.getByRole('button', {name: 'Send message'}).click();
    await expect(form.getByText('Enter an email address')).toBeVisible();
    await form.getByRole('textbox', {name: 'How can we reach you?'}).fill('mia.private@example.com');
    await form.getByRole('button', {name: 'Send message'}).click();
    await expect(page.getByText('Your message was sent. We will get back to you.')).toBeVisible();
    await expect(form).toBeHidden();

    // Without a reload, and not under another topic.
    const topics = office.getByRole('group', {name: 'Topics'});

    const row = office.getByRole('row').filter({hasText: text});

    await expect(row).toContainText('New');
    await topics.getByRole('button', {name: /^Problem/}).click();
    await expect(row).toHaveCount(0);
    await topics.getByRole('button', {name: /^Idea/}).click();
    await expect(row).toBeVisible();
    await office.getByPlaceholder('Search for messages or people').fill(hostess.id);
    await expect(office.getByRole('row')).toHaveCount(2);
    await row.click();
    const details = office.getByRole('dialog', {name: 'Mia Member'});

    await expect(details.getByText(text)).toBeVisible();
    await expect(details.getByText(hostess.email)).toBeVisible();
    await expect(details.getByText('/operations/reservations')).toBeVisible();
    await expect(details.getByRole('link', {name: 'Answer'})).toHaveAttribute('href', /^mailto:mia\.private@example\.com\?/);
    await details.getByRole('button', {name: 'Mark as done'}).click();
    await expect(office.getByText('The message is marked as done.')).toBeVisible();
    await expect(row).toContainText('Done');
});
