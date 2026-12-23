import type { Locator, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { button, DATA_TIMEOUT, isIos, openMenu, openSchedule, textbox, visible, visibleTitle } from './helpers';

// The About page has no toolbar title; its content starts with an "About" heading instead.
const expectAboutPage = async (page: Page): Promise<void> => {
  await expect(visible(page.getByRole('heading', { name: 'About', level: 3 }))).toBeVisible();
};

/* Opens the About page's More options popover. */
const openAboutOptions = async (page: Page): Promise<Locator> => {
  await page.getByRole('tab', { name: 'About' }).click();
  await expectAboutPage(page);
  await button(page, 'More options').click();
  const popover = visible(page.locator('ion-popover')).filter({ hasText: 'Learn Ionic' });
  await expect(popover).toBeVisible();
  return popover;
};

test.beforeEach(async ({ page }) => {
  // Keep the map tests off the network: the tiles are decoration, not app behavior.
  await page.route('https://*.tile.openstreetmap.org/**', (route) => route.abort());
  await openSchedule(page);
});

test.describe('Navigation', () => {
  test('the side menu reaches each page', async ({ page }) => {
    const pages = [
      { link: 'Speakers', url: /\/tabs\/speakers$/, title: 'Speakers' },
      { link: 'Map', url: /\/tabs\/map$/, title: 'Map' },
      { link: 'About', url: /\/tabs\/about$/, title: null },
      { link: /^Sign In/, url: /\/signin$/, title: 'Sign In' },
      { link: 'Support', url: /\/support$/, title: 'Support' },
      { link: 'Settings', url: /\/settings$/, title: 'Settings' },
      { link: 'Schedule', url: /\/tabs\/schedule$/, title: 'Schedule' },
    ];

    for (const { link, url, title } of pages) {
      const menu = await openMenu(page);
      await menu.getByRole('link', { name: link, exact: typeof link === 'string' }).click();

      await expect(page).toHaveURL(url);
      await expect(menu).toBeHidden();
      if (title) {
        await expect(visibleTitle(page)).toHaveText(title);
      } else {
        await expectAboutPage(page);
      }
      // The menu marks the page that is open
      if (typeof link === 'string') {
        await expect(page.locator('ion-menu ion-item.selected')).toHaveText(link);
      }
    }
  });

  test('the side menu changes pages without a page transition', async ({ page }) => {
    for (const { name, title } of [
      { name: /^Sign In/, title: 'Sign In' },
      { name: 'Support', title: 'Support' },
      { name: 'Schedule', title: 'Schedule' },
    ]) {
      const menu = await openMenu(page);
      // Collect every page that animates while the menu link changes the page
      await page.evaluate(() => {
        const w = window as unknown as { animatedPages: string[]; pagePoll: number };
        w.animatedPages = [];
        w.pagePoll = window.setInterval(() => {
          for (const animation of document.getAnimations()) {
            const target = (animation.effect as KeyframeEffect | null)?.target;
            const animatedPage = target?.closest('ion-router-outlet .ion-page');
            if (animatedPage && !target?.closest('ion-menu')) {
              w.animatedPages.push(animatedPage.className);
            }
          }
        }, 10);
      });
      await menu.getByRole('link', { name, exact: typeof name === 'string' }).click();
      await expect(visibleTitle(page)).toHaveText(title);
      await page.waitForTimeout(600);

      const animatedPages = await page.evaluate(() => {
        const w = window as unknown as { animatedPages: string[]; pagePoll: number };
        window.clearInterval(w.pagePoll);
        return w.animatedPages;
      });
      expect(animatedPages, `${title} should not slide in`).toEqual([]);
    }
  });

  test('the menu shows the conference and groups its pages', async ({ page }) => {
    const menu = await openMenu(page);

    await expect(menu.locator('.menu-brand')).toContainText('Ionic Conference');
    await expect(menu.locator('.menu-brand')).toContainText('October 12–14, 2027');
    await expect(menu.locator('.menu-brand')).toContainText('Madison, WI');
    await expect(menu.locator('.menu-guest')).toContainText('Save your favorites');
    await expect(menu.locator('ion-list-header')).toHaveText(['Conference', 'App']);
    await expect(menu.locator('.menu-user')).toHaveCount(0);
  });

  test('an unknown address opens the schedule', async ({ page }) => {
    await page.goto('/no-such-page');

    await expect(page).toHaveURL(/\/tabs\/schedule$/);
  });

  test('the tab bar reaches each tab', async ({ page }) => {
    const tabs = [
      { name: 'Speakers', url: /\/tabs\/speakers$/ },
      { name: 'Map', url: /\/tabs\/map$/ },
      { name: 'About', url: /\/tabs\/about$/ },
      { name: 'Schedule', url: /\/tabs\/schedule$/ },
    ];

    for (const { name, url } of tabs) {
      await page.getByRole('tab', { name }).click();

      await expect(page).toHaveURL(url);
      await expect(page.getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true');
      // The menu marks the same page as the tab bar
      await expect(page.locator('ion-menu ion-item.selected')).toHaveText(name);
      if (name === 'About') {
        await expectAboutPage(page);
      } else {
        await expect(visibleTitle(page)).toHaveText(name);
      }
    }
  });

  test('the menu reopens the tutorial', async ({ page }) => {
    const menu = await openMenu(page);
    await menu.getByRole('button', { name: 'Show Tutorial' }).click();

    await expect(page).toHaveURL(/\/tutorial$/);
    await expect(page.getByRole('heading', { name: 'Welcome to ICA' })).toBeVisible();
  });

  test('the Map page renders the map with the conference locations', async ({ page }) => {
    await page.getByRole('tab', { name: 'Map' }).click();
    await expect(visibleTitle(page)).toHaveText('Map');

    const map = visible(page.locator('.map-canvas'));
    await expect(map).toHaveClass(/leaflet-container/);
    await expect(map).toHaveClass(/show-map/);
    await expect(map.getByRole('button', { name: 'Marker' })).toHaveCount(2, { timeout: DATA_TIMEOUT });
  });

  test('the About page shows the conference date and location', async ({ page }) => {
    await page.getByRole('tab', { name: 'About' }).click();

    const about = visible(page.locator('ion-content')).filter({ hasText: 'The Ionic Conference is a three-day event' });
    await expect(about).toContainText('a three-day event taking place October 12–14, 2027');
    await expect(about.locator('ion-item').filter({ hasText: 'Dates' })).toContainText('October 12–14, 2027');
    await expect(about.locator('ion-item').filter({ hasText: 'Location' })).toContainText('Madison, WI');
    await expect(about).toContainText('ica2027');
  });

  test('the About page Location opens the map', async ({ page }) => {
    await page.getByRole('tab', { name: 'About' }).click();
    await expectAboutPage(page);
    const about = visible(page.locator('ion-content')).filter({ hasText: 'The Ionic Conference is a three-day event' });

    await about.locator('ion-item').filter({ hasText: 'Location' }).click();

    await expect(page).toHaveURL(/\/tabs\/map$/);
    await expect(visibleTitle(page)).toHaveText('Map');
  });

  test('the Dates calendar shows the conference days and cannot change them', async ({ page }) => {
    await page.getByRole('tab', { name: 'About' }).click();
    const about = visible(page.locator('ion-content')).filter({ hasText: 'The Ionic Conference is a three-day event' });

    await about.locator('ion-item').filter({ hasText: 'Dates' }).click();
    const popover = page.locator('ion-popover').filter({ has: page.locator('ion-datetime') });
    const calendar = popover.locator('ion-datetime');
    await expect(calendar).toContainText('October 2027');
    for (const name of ['Tuesday, October 12', 'Wednesday, October 13', 'Thursday, October 14']) {
      await expect(calendar.getByRole('button', { name })).toHaveAttribute('aria-selected', 'true');
    }
    // The calendar is read-only, so the other days cannot be picked.
    await expect(calendar.getByRole('button', { name: 'Monday, October 18' })).toBeDisabled();

    await page.keyboard.press('Escape');
    await expect(popover).toBeHidden();
  });

  test('the About page More options open the Ionic links in a new tab', async ({ page, context }) => {
    // The links open external sites; answer them locally so the test stays off the network.
    await context.route(/^https:\/\/(showcase\.)?(ionicframework|github)\.com\//, (route) =>
      route.fulfill({ body: '' }),
    );
    const links = [
      { name: 'Learn Ionic', url: 'https://ionicframework.com/getting-started' },
      { name: 'Documentation', url: 'https://ionicframework.com/docs/' },
      { name: 'Showcase', url: 'https://showcase.ionicframework.com/' },
      { name: 'GitHub Repo', url: 'https://github.com/ionic-team/ionic-framework' },
    ];

    for (const { name, url } of links) {
      const popover = await openAboutOptions(page);
      const popup = page.waitForEvent('popup');
      await popover.getByRole('button', { name }).click();

      const tab = await popup;
      await expect(tab).toHaveURL(url);
      await tab.close();
      await expect(popover).toBeHidden();
      await expect(page).toHaveURL(/\/tabs\/about$/);
    }
  });

  test('the About page More options open the Support page', async ({ page }) => {
    const popover = await openAboutOptions(page);
    await popover.getByRole('button', { name: 'Support' }).click();

    await expect(page).toHaveURL(/\/support$/);
    await expect(popover).toBeHidden();
    await expect(visibleTitle(page)).toHaveText('Support');
  });

  test('the Support page says that messages are not actually sent', async ({ page }) => {
    const menu = await openMenu(page);
    await menu.getByRole('link', { name: 'Support' }).click();

    await expect(visible(page.getByText('This is a demo. No real support requests will be submitted.'))).toBeVisible();
    await expect(page.locator('ion-toast')).toHaveCount(0);
  });

  test('the Support page confirms when a message is sent', async ({ page }) => {
    const menu = await openMenu(page);
    await menu.getByRole('link', { name: 'Support' }).click();
    await expect(visibleTitle(page)).toHaveText('Support');

    const message = textbox(page, 'Message');
    await message.fill('The schedule is great!');
    await visible(page.getByRole('button', { name: 'Send' })).click();

    const toast = page.locator('ion-toast').filter({ hasText: 'Your message was not sent. This is a demo.' });
    await expect(toast).toBeVisible();
    await expect(message).toHaveValue('');
    await expect(visible(page.getByText('Support message is required'))).toHaveCount(0);
    // The toast closes on its own and sits clear of the Send button
    const toastBox = await toast.locator('.toast-wrapper').boundingBox();
    const sendBox = await visible(page.getByRole('button', { name: 'Send' })).boundingBox();
    expect(toastBox!.y).toBeGreaterThan(sendBox!.y + sendBox!.height);
    await expect(toast).toHaveCount(0, { timeout: 6000 });
  });

  test('the Support page shows one confirmation when two messages are sent quickly', async ({ page }) => {
    const menu = await openMenu(page);
    await menu.getByRole('link', { name: 'Support' }).click();
    const message = textbox(page, 'Message');
    const send = visible(page.getByRole('button', { name: 'Send' }));

    await message.fill('The schedule is great!');
    await send.click();
    await expect(page.getByText('Your message was not sent. This is a demo.')).toBeVisible();
    await message.fill('So is the map!');
    await send.click();

    await expect(page.getByText('Your message was not sent. This is a demo.')).toBeVisible();
    // The confirmation closes on its own after 3 seconds, so count the toasts once instead of waiting for it to go.
    expect(await visible(page.locator('ion-toast')).count()).toBe(1);
  });

  test('the Support page requires a message', async ({ page }) => {
    const menu = await openMenu(page);
    await menu.getByRole('link', { name: 'Support' }).click();
    await expect(visibleTitle(page)).toHaveText('Support');
    const send = visible(page.getByRole('button', { name: 'Send' }));
    // Only iOS shows a hint under the group, which the error replaces
    const hint = visible(page.getByText('Ask a question or tell us what went wrong'));
    await expect(hint).toHaveCount((await isIos(page)) ? 1 : 0);
    const sendTop = (await send.boundingBox())?.y;

    await send.click();

    await expect(visible(page.getByText('Support message is required'))).toBeVisible();
    await expect(hint).toHaveCount(0);
    // The error fills the line kept for it under the field, so the form does not move
    expect((await send.boundingBox())?.y).toBe(sendTop);
    await expect(page.getByText('Your message was not sent. This is a demo.')).toHaveCount(0);

    await textbox(page, 'Message').fill('Hello');
    await expect(visible(page.getByText('Support message is required'))).toHaveCount(0);
  });

  test('the Support page asks before leaving with an unsent message', async ({ page }) => {
    let menu = await openMenu(page);
    await menu.getByRole('link', { name: 'Support' }).click();
    await expect(visibleTitle(page)).toHaveText('Support');
    const message = textbox(page, 'Message');
    await message.fill('Unsent message');

    menu = await openMenu(page);
    await menu.getByRole('link', { name: 'Schedule', exact: true }).click();
    const alert = page.getByRole('alertdialog', { name: 'Leave this page?' });
    await expect(alert).toContainText('Your support message will not be submitted.');
    await alert.getByRole('button', { name: 'Stay' }).click();

    await expect(alert).toHaveCount(0);
    await expect(page).toHaveURL(/\/support$/);
    await expect(visibleTitle(page)).toHaveText('Support');
    await expect(message).toHaveValue('Unsent message');

    menu = await openMenu(page);
    await menu.getByRole('link', { name: 'Schedule', exact: true }).click();
    await alert.getByRole('button', { name: 'Leave' }).click();

    await expect(page).toHaveURL(/\/tabs\/schedule$/);
    await expect(visibleTitle(page)).toHaveText('Schedule');
  });

  test('the Support page asks before showing the tutorial with an unsent message', async ({ page }) => {
    let menu = await openMenu(page);
    await menu.getByRole('link', { name: 'Support' }).click();
    await expect(visibleTitle(page)).toHaveText('Support');
    const message = textbox(page, 'Message');
    await message.fill('Unsent message');

    menu = await openMenu(page);
    await menu.getByRole('button', { name: 'Show Tutorial' }).click();
    const alert = page.getByRole('alertdialog', { name: 'Leave this page?' });
    await alert.getByRole('button', { name: 'Stay' }).click();

    // Staying leaves the menu and the tutorial state as they were.
    await expect(alert).toHaveCount(0);
    await expect(page).toHaveURL(/\/support$/);
    await expect(message).toHaveValue('Unsent message');
    expect(await page.evaluate(() => localStorage.getItem('CapacitorStorage.ion_did_tutorial'))).toBe('true');

    menu = await openMenu(page);
    await menu.getByRole('button', { name: 'Show Tutorial' }).click();
    await alert.getByRole('button', { name: 'Leave' }).click();

    await expect(page).toHaveURL(/\/tutorial$/);
  });

  test('the Support page leaves without asking when the message is empty', async ({ page }) => {
    const menu = await openMenu(page);
    await menu.getByRole('link', { name: 'Support' }).click();
    await expect(visibleTitle(page)).toHaveText('Support');

    await (await openMenu(page)).getByRole('link', { name: 'Schedule', exact: true }).click();

    await expect(page).toHaveURL(/\/tabs\/schedule$/);
    await expect(visibleTitle(page)).toHaveText('Schedule');
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });
});
