import type { Locator, Page } from '@playwright/test';
import { expect } from '@playwright/test';

// Generous bound for the first render of anything read from /data/data.json.
export const DATA_TIMEOUT = 15_000;

// Ionic keeps pages it has shown in the DOM (hidden), so only look at visible elements.
export const visible = (locator: Locator): Locator => locator.filter({ visible: true });

export const visibleTitle = (page: Page): Locator => visible(page.locator('ion-title')).first();

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// The conference categories, which label each session card before its name
const CATEGORIES = ['Ionic', 'Angular', 'React', 'Vue', 'Design', 'Tooling', 'Community'];
// General events have an event badge instead of a category chip
const EVENT_TYPES = ['Registration', 'Food & Drink', 'Break', 'Conference Event', 'Social Event'];
const CARD_LABELS = [...CATEGORIES, ...EVENT_TYPES].map(escapeRegExp).join('|');

/* The link that opens a session from the schedule. Its name starts with its category chips or event badge, if any. */
export const sessionLink = (page: Page, name: string): Locator =>
  visible(page.getByRole('link', { name: new RegExp(`^(?:(?:${CARD_LABELS}) )*${escapeRegExp(name)} `) }));

/* A session's sliding item on the schedule (its text lives here, not in the link's shadow root). */
export const sessionItem = (page: Page, name: string): Locator =>
  visible(page.locator('ion-item-sliding')).filter({
    has: page.getByRole('heading', { name, exact: true }),
  });

/* A day's tab in the schedule's day row, by its full name such as "Wednesday, October 13". */
export const dayTab = (page: Page, day: string): Locator => visible(page.getByRole('tab', { name: day, exact: true }));

/* Shows the sessions of a day by picking it in the day row. */
export const selectDay = async (page: Page, day: string): Promise<void> => {
  // The tab inside the segment button ignores pointer events, so tap the segment button around it.
  await visible(page.locator('ion-segment-button'))
    .filter({ has: dayTab(page, day) })
    .click();
  await expect(dayTab(page, day)).toHaveAttribute('aria-selected', 'true');
};

/* Turns the filter's Favorites only toggle on or off and applies the filter. */
export const showFavoritesOnly = async (page: Page, on: boolean): Promise<void> => {
  await visible(page.getByRole('button', { name: 'Filter', exact: true })).click();
  const modal = page.locator('ion-modal');
  const toggle = modal.getByRole('switch', { name: 'Favorites only' });
  if ((await toggle.isChecked()) !== on) {
    await toggle.click();
  }
  await expect(toggle).toBeChecked({ checked: on });
  await modal.getByRole('button', { name: 'Done' }).click();
  await expect(modal).toBeHidden();
};

/* The visible pages inside the tabs (an outgoing page can still be visible mid-transition). */
export const tabPage = (page: Page): Locator => visible(page.locator('ion-tabs ion-router-outlet > .ion-page'));

/* Whether Ionic picked iOS mode, which it marks on the html element. */
export const isIos = async (page: Page): Promise<boolean> =>
  (await page.locator('html').getAttribute('mode')) === 'ios';

/* The toolbar back button, named "back" in Material Design and labelled "Back" in iOS. */
export const backButton = (page: Page): Locator =>
  // The iOS page transition animates a copy of the back button outside the toolbar and leaves it hidden there.
  visible(page.locator('ion-toolbar').getByRole('button', { name: /^back$/i }));

/* A button found by its exact accessible name, e.g. the toolbar's icon-only "Search" or "Add favorite". */
export const button = (scope: Page | Locator, name: string): Locator =>
  visible(scope.getByRole('button', { name, exact: true }));

/* Shows the schedule's searchbar: iOS has it under the large title, Material Design behind the Search button. */
export const openSearch = async (page: Page): Promise<Locator> => {
  if (!(await isIos(page))) {
    await button(page, 'Search').click();
  }
  return visible(page.getByRole('searchbox'));
};

/* Skips the tutorial and waits for the schedule's sessions to load. */
export const openSchedule = async (page: Page): Promise<void> => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page).toHaveURL(/\/tabs\/schedule$/);
  await expect(sessionLink(page, 'Registration and Badge Pickup')).toBeVisible({ timeout: DATA_TIMEOUT });
};

/* A visible form field by its label. On iOS, Ionic briefly clones a focused input while it scrolls it into view. */
export const textbox = (page: Page, name: string): Locator =>
  visible(page.getByRole('textbox', { name })).and(page.locator(':not(.cloned-input)'));

export const fillCredentials = async (page: Page, username: string, password: string): Promise<void> => {
  await textbox(page, 'Username').fill(username);
  await textbox(page, 'Password').fill(password);
};

export const openSignin = async (page: Page): Promise<void> => {
  const menu = await openMenu(page);
  await menu.getByRole('link', { name: /^Sign In/ }).click();
  await expect(page).toHaveURL(/\/signin$/);
  await expect(visibleTitle(page)).toHaveText('Sign In');
};

/* Signs in from the menu's Sign In card, which then opens the schedule. */
export const signIn = async (page: Page, username: string): Promise<void> => {
  await openSignin(page);
  await fillCredentials(page, username, 'secret');
  await visible(page.getByRole('button', { name: 'Sign In' })).click();
  await expect(page).toHaveURL(/\/tabs\/schedule$/);
};

export const openMenu = async (page: Page): Promise<Locator> => {
  const menu = page.getByRole('navigation', { name: 'menu' });
  // Let the menu finish closing if a menu item was just tapped.
  await expect(menu).toBeHidden();
  // Right after a navigation the outgoing page's menu button can still be visible and then
  // disappear mid-click, so retry until the menu is open. Every menu button opens the same menu.
  await expect(async () => {
    if (!(await menu.isVisible())) {
      await visible(page.getByRole('button', { name: 'menu', exact: true }))
        .first()
        .click({ timeout: 1000 });
    }
    await expect(menu).toBeVisible({ timeout: 1000 });
  }).toPass();
  // The menu shows as soon as it starts opening, but only takes focus (and so closes on Escape) once it is open.
  await expect
    .poll(() => menu.evaluate((element) => (element as HTMLElement & { isOpen: () => Promise<boolean> }).isOpen()))
    .toBe(true);
  return menu;
};

/* Swipes a session's sliding item to the left to reveal its options. */
export const swipeOpen = async (page: Page, slidingItem: Locator): Promise<void> => {
  // Center the item so the floating share button at the bottom of the schedule does not cover it.
  await slidingItem.evaluate((element) => element.scrollIntoView({ block: 'center' }));
  // A sliding item ignores a new swipe while it is still animating closed.
  await expect(slidingItem).not.toHaveClass(/item-sliding-active-slide/);
  const box = await slidingItem.boundingBox();
  if (!box) throw new Error('The item to swipe is not visible');
  const y = box.y + box.height / 2;
  const startX = box.x + box.width - 20;
  await page.mouse.move(startX, y);
  await page.mouse.down();
  await page.mouse.move(startX - 250, y, { steps: 10 });
  await page.mouse.up();
};
