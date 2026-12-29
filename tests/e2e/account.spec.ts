import type { Locator, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import {
  DATA_TIMEOUT,
  fillCredentials,
  isIos,
  openMenu,
  openSchedule,
  openSignin,
  signIn,
  textbox,
  visible,
  visibleTitle,
} from './helpers';

const closeMenu = async (page: Page, menu: Locator): Promise<void> => {
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
};

const expectLoggedIn = async (page: Page): Promise<void> => {
  const menu = await openMenu(page);
  await expect(menu.locator('.menu-user')).toBeVisible();
  await expect(menu.getByRole('button', { name: 'Sign Out' })).toBeVisible();
  await expect(menu.locator('.menu-guest')).toHaveCount(0);
  await closeMenu(page, menu);
};

const expectLoggedOut = async (page: Page): Promise<void> => {
  const menu = await openMenu(page);
  await expect(menu.getByRole('link', { name: /^Sign In/ })).toBeVisible();
  await expect(menu.locator('.menu-user')).toHaveCount(0);
  await expect(menu.getByRole('button', { name: 'Sign Out' })).toHaveCount(0);
  await closeMenu(page, menu);
};

// Opens the Account page from who is signed in at the top of the menu.
const openAccount = async (page: Page): Promise<void> => {
  const menu = await openMenu(page);
  await menu.locator('.menu-user').click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(visibleTitle(page)).toHaveText('Account');
};

const accountPage = (page: Page): Locator => visible(page.locator('ion-content.page-account'));

const accountUsername = (page: Page): Locator => accountPage(page).locator('h2');

const accountPicture = (page: Page): Locator => accountPage(page).locator('.user-avatar img');

const initials =
  'https://api.dicebear.com/9.x/initials/svg?seed=ionitron&backgroundColor=e0eafc&textColor=0054e9&fontWeight=600';

// A 1x1 PNG to pick from the browser file picker
const onePixelPng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==',
  'base64',
);

// Waits for the app to come back after a reload (the menu button only shows once it has mounted).
const reload = async (page: Page): Promise<void> => {
  await page.reload();
  await expect(visible(page.getByRole('button', { name: 'menu' }))).toBeVisible({ timeout: DATA_TIMEOUT });
};

test.beforeEach(async ({ page }) => {
  // The initials come from an online avatar service; answer with a blank picture so the tests stay offline.
  await page.route('https://api.dicebear.com/**', (route) =>
    route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg"/>' }),
  );
  await openSchedule(page);
});

test.describe('Account', () => {
  test('the menu starts logged out', async ({ page }) => {
    await expectLoggedOut(page);
  });

  test('signing in marks the user logged in', async ({ page }) => {
    await signIn(page, 'ionitron');

    await expectLoggedIn(page);
  });

  test('signing in requires a username and a password', async ({ page }) => {
    await openSignin(page);
    await visible(page.getByRole('button', { name: 'Sign In' })).click();
    await expect(page).toHaveURL(/\/signin$/);

    await textbox(page, 'Username').fill('ionitron');
    await visible(page.getByRole('button', { name: 'Sign In' })).click();

    await expect(page).toHaveURL(/\/signin$/);
    await expectLoggedOut(page);
  });

  test('pressing Enter in the password field signs in', async ({ page }) => {
    await openSignin(page);

    await fillCredentials(page, 'ionitron', 'secret');
    await textbox(page, 'Password').press('Enter');

    await expect(page).toHaveURL(/\/tabs\/schedule$/);
    await expectLoggedIn(page);
  });

  for (const path of ['/signin', '/signup']) {
    test(`the password toggle on ${path} shows and hides the password`, async ({ page }) => {
      await page.goto(path);
      const password = textbox(page, 'Password');
      await password.fill('secret');
      await expect(password).toHaveAttribute('type', 'password');

      await visible(page.getByRole('button', { name: 'Show password' })).click();
      await expect(password).toHaveAttribute('type', 'text');

      await visible(page.getByRole('button', { name: 'Hide password' })).click();
      await expect(password).toHaveAttribute('type', 'password');
    });
  }

  test('the Sign In page shows a required message once a field is touched', async ({ page }) => {
    await openSignin(page);
    const username = textbox(page, 'Username');
    await expect(visible(page.getByText('Username is required'))).toHaveCount(0);

    await username.focus();
    await username.blur();

    // iOS names the field in the one line under the form, Material Design under the field itself
    await expect(visible(page.getByText('Username is required'))).toBeVisible();
    await expect(visible(page.getByText('Password is required'))).toHaveCount(0);
  });

  test('the Sign In page links to Sign Up and back', async ({ page }) => {
    await openSignin(page);
    await visible(page.getByRole('button', { name: 'Sign up' })).click();

    await expect(page).toHaveURL(/\/signup$/);
    await expect(visibleTitle(page)).toHaveText('Sign Up');

    await visible(page.getByRole('button', { name: 'Sign in' })).click();

    await expect(page).toHaveURL(/\/signin$/);
    await expect(visibleTitle(page)).toHaveText('Sign In');
  });

  test('signing up logs the user in', async ({ page }) => {
    await openSignin(page);
    await visible(page.getByRole('button', { name: 'Sign up' })).click();
    await expect(page).toHaveURL(/\/signup$/);
    // Sign Up replaces Sign In, which leaves once the new page is in
    await expect(page.locator('.page-signin')).toHaveCount(0);

    await fillCredentials(page, 'newbie', 'secret');
    await visible(page.getByRole('button', { name: 'Create Account' })).click();

    await expect(page).toHaveURL(/\/tabs\/schedule$/);
    await expectLoggedIn(page);
    await openAccount(page);
    await expect(accountUsername(page)).toHaveText('newbie');
  });

  test('signing up requires a username and a password', async ({ page }) => {
    await page.goto('/signup');

    await textbox(page, 'Username').fill('newbie');
    await visible(page.getByRole('button', { name: 'Create Account' })).click();

    await expect(visible(page.getByText('Password is required'))).toBeVisible();
    await expect(page).toHaveURL(/\/signup$/);
    await expectLoggedOut(page);
  });

  for (const form of [
    { name: 'Sign In', path: '/signin', button: 'Sign In' },
    { name: 'Sign Up', path: '/signup', button: 'Create Account' },
  ]) {
    test(`the ${form.name} page shows the required messages when submitted empty`, async ({ page }) => {
      await page.goto(form.path);
      const button = visible(page.getByRole('button', { name: form.button, exact: true }));
      const demoNote = visible(page.getByText('This demo accepts any username and password.'));
      await expect(demoNote).toBeVisible();
      const ios = await isIos(page);
      const errors = ios ? ['Username and password are required'] : ['Username is required', 'Password is required'];
      for (const error of errors) {
        await expect(visible(page.getByText(error))).toHaveCount(0);
      }
      const buttonTop = (await button.boundingBox())?.y;

      await button.click();

      for (const error of errors) {
        await expect(visible(page.getByText(error))).toBeVisible();
      }
      await expect(demoNote).toBeVisible();
      // The errors fill the line kept for them under the fields, so the form does not move. The exception is
      // iOS on a short screen, which makes room between the message and the button.
      const short = (page.viewportSize()?.height ?? 0) <= 700;
      const moved = ((await button.boundingBox())?.y ?? 0) - (buttonTop ?? 0);
      expect(moved).toBe(ios && short ? 12 : 0);
      await expect(page).toHaveURL(new RegExp(`${form.path}$`));
    });
  }

  test('the Account page redirects to Sign In while logged out', async ({ page }) => {
    await page.goto('/account');

    await expect(page).toHaveURL(/\/signin$/);
    await expect(visibleTitle(page)).toHaveText('Sign In');
  });

  test('the Account page shows the username and can change it', async ({ page }) => {
    await signIn(page, 'ionitron');
    await openAccount(page);
    await expect(accountUsername(page)).toHaveText('ionitron');

    await visible(page.getByText('Change Username')).click();
    const alert = page.getByRole('alertdialog', { name: 'Change Username' });
    const input = alert.getByRole('textbox');
    await expect(input).toHaveValue('ionitron');
    await input.fill('capacitor');
    await alert.getByRole('button', { name: 'Ok' }).click();
    await expect(alert).toBeHidden();

    await expect(accountUsername(page)).toHaveText('capacitor');

    // The new username is saved, and the Account page opens directly while logged in.
    await page.reload();
    await expect(accountUsername(page)).toHaveText('capacitor', { timeout: DATA_TIMEOUT });
  });

  test('the menu shows who is logged in and follows a username change', async ({ page }) => {
    await signIn(page, 'ionitron');
    let menu = await openMenu(page);
    await expect(menu.locator('.menu-user h2')).toHaveText('ionitron');
    await closeMenu(page, menu);

    await openAccount(page);
    await visible(page.getByText('Change Username')).click();
    const alert = page.getByRole('alertdialog', { name: 'Change Username' });
    await alert.getByRole('textbox').fill('ionic-fan');
    await alert.getByRole('button', { name: 'Ok' }).click();
    await expect(accountUsername(page)).toHaveText('ionic-fan');

    menu = await openMenu(page);
    await expect(menu.locator('.menu-user h2')).toHaveText('ionic-fan');
  });

  test('the Account page updates the picture from the library and can go back to the initials', async ({ page }) => {
    await signIn(page, 'ionitron');
    await openAccount(page);
    await expect(accountPicture(page)).toHaveAttribute('src', initials);

    await visible(page.getByText('Update Picture')).click();
    const actionSheet = page.locator('ion-action-sheet');
    await expect(actionSheet.getByRole('button', { name: 'Use Initials' })).toHaveCount(0);
    // On the web, the library opens the browser file picker
    const fileChooser = page.waitForEvent('filechooser');
    await actionSheet.getByRole('button', { name: 'Choose from Library' }).click();
    await (await fileChooser).setFiles({ name: 'me.png', mimeType: 'image/png', buffer: onePixelPng });

    await expect(accountPicture(page)).toHaveAttribute('src', /^data:image\/jpeg;base64,/);
    const menu = await openMenu(page);
    await expect(menu.locator('.menu-user img')).toHaveAttribute('src', /^data:image\/jpeg;base64,/);
    await closeMenu(page, menu);

    await reload(page);
    await expect(accountPicture(page)).toHaveAttribute('src', /^data:image\/jpeg;base64,/);

    // Tapping the picture opens the same options
    await accountPage(page).getByLabel('Update Picture').click();
    await actionSheet.getByRole('button', { name: 'Use Initials' }).click();
    await expect(accountPicture(page)).toHaveAttribute('src', initials);
  });

  test('the Account page changes the password once it is entered twice the same way', async ({ page }) => {
    await signIn(page, 'ionitron');
    await openAccount(page);
    await visible(page.getByText('Change Password')).click();
    const alert = page.getByRole('alertdialog', { name: 'Change Password' });

    await alert.getByRole('button', { name: 'Ok' }).click();
    await expect(alert.getByText('Enter a new password')).toBeVisible();

    await alert.getByLabel('New Password').fill('new-secret');
    await alert.getByLabel('Confirm Password').fill('new-secrte');
    await alert.getByRole('button', { name: 'Ok' }).click();
    await expect(alert.getByText('The passwords do not match')).toBeVisible();

    await alert.getByLabel('Confirm Password').fill('new-secret');
    await alert.getByRole('button', { name: 'Ok' }).click();
    await expect(alert).toBeHidden();
    await expect(page.getByText('Your password has been changed.')).toBeVisible();
  });

  test('the Account page keeps the username when the change is cancelled', async ({ page }) => {
    await signIn(page, 'ionitron');
    await openAccount(page);

    await visible(page.getByText('Change Username')).click();
    const alert = page.getByRole('alertdialog', { name: 'Change Username' });
    await alert.getByRole('textbox').fill('capacitor');
    await alert.getByRole('button', { name: 'Cancel' }).click();
    await expect(alert).toBeHidden();

    await expect(accountUsername(page)).toHaveText('ionitron');
  });

  test('signing out from the menu returns to the logged-out state', async ({ page }) => {
    await signIn(page, 'ionitron');
    await (await openMenu(page)).getByRole('button', { name: 'Sign Out' }).click();

    await expect(page).toHaveURL(/\/tabs\/schedule$/);
    await expectLoggedOut(page);

    // Signing out is saved too.
    await reload(page);
    await expectLoggedOut(page);
  });

  test('signing out from the Account page asks first and opens the Sign In page', async ({ page }) => {
    await signIn(page, 'ionitron');
    await openAccount(page);

    await accountPage(page).getByText('Sign Out').click();
    const alert = page.getByRole('alertdialog', { name: 'Sign Out?' });
    await alert.getByRole('button', { name: 'Cancel' }).click();
    await expect(alert).toHaveCount(0);
    await expect(page).toHaveURL(/\/account$/);

    await accountPage(page).getByText('Sign Out').click();
    await alert.getByRole('button', { name: 'Sign Out' }).click();

    await expect(page).toHaveURL(/\/signin$/);
    await expect(visibleTitle(page)).toHaveText('Sign In');
    await expectLoggedOut(page);
  });

  test('signing in again after signing out from the Account page shows the schedule', async ({ page }) => {
    await signIn(page, 'ionitron');
    await openAccount(page);

    await (await openMenu(page)).getByRole('button', { name: 'Sign Out' }).click();
    await expect(page).toHaveURL(/\/tabs\/schedule$/);
    await expect(page.locator('ion-content.page-account')).toBeHidden();
    await signIn(page, 'ionitron');

    await expect(page.locator('ion-content.page-account')).toBeHidden();
    await expect(visibleTitle(page)).toHaveText('Schedule');
  });

  test('signing in survives a reload', async ({ page }) => {
    await signIn(page, 'ionitron');

    await reload(page);

    await expectLoggedIn(page);
    await openAccount(page);
    await expect(accountUsername(page)).toHaveText('ionitron');
  });
});
