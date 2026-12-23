import type { Locator, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import {
  button,
  dayTab,
  isIos,
  openSchedule,
  openSearch,
  sessionItem,
  sessionLink,
  selectDay,
  showFavoritesOnly,
  swipeOpen,
  visible,
} from './helpers';

/* Favorites a session with its sliding item and confirms the alert. */
const addFavorite = async (page: Page, name: string): Promise<void> => {
  const item = sessionItem(page, name);
  await swipeOpen(page, item);
  await item.getByRole('button', { name: 'Favorite' }).click();
  await expect(page.getByRole('alertdialog', { name: 'Favorite Added' })).toBeVisible();
  await page.getByRole('button', { name: 'OK' }).click();
};

// A session on the first day that is neither a meal nor a break.
const KEYNOTE = 'Keynote: Building for Every Platform';

// The Design session on the first day, which ends five minutes before the next sessions start.
const DESIGN_SESSION = 'Designing Cross-Platform Experiences That Feel Native';

/* The fill and leading accent of a session card, and the dot color of its category chip or event badge. */
const cardColors = (item: Locator) =>
  item.evaluate((sliding) => {
    const item = sliding.querySelector('ion-item')!;
    const native = item.shadowRoot!.querySelector('.item-native')!;
    const chip = sliding.querySelector('.category-chip, .event-badge')!;
    return {
      surface: getComputedStyle(native).backgroundColor,
      accentWidth: getComputedStyle(item).borderInlineStartWidth,
      accentColor: getComputedStyle(item).borderInlineStartColor,
      dot: getComputedStyle(chip, '::before').backgroundColor,
    };
  });

test.beforeEach(async ({ page }) => {
  await openSchedule(page);
});

test.describe('Schedule', () => {
  test('lists the sessions grouped by time', async ({ page }) => {
    const groups = visible(page.locator('ion-item-group'));
    await expect(groups.locator('ion-item-divider')).toHaveText([
      '7:30 am',
      '8:30 am',
      '9:30 am',
      '10:00 am',
      '11:00 am',
      '12:30 pm',
      '1:30 pm',
      '2:30 pm',
      '3:30 pm',
      '3:45 pm',
      '5:00 pm',
    ]);

    const eleven = groups.filter({ hasText: '11:00 am' });
    await expect(eleven.getByRole('heading')).toHaveText([
      'Navigation Patterns in Ionic',
      'Workshop: Capacitor Plugins from Scratch',
      'Accessible Mobile Interfaces',
      'TypeScript-First Ionic Vue Apps',
    ]);
    await expect(sessionItem(page, 'Getting Started with Ionic')).toContainText('10:00 am – 10:45 am · Lecture Hall');

    // The Design session is the only one at 9:30 and ends at 9:55, before the 10:00 sessions.
    const nineThirty = groups.filter({ has: page.getByText('9:30 am', { exact: true }) });
    await expect(nineThirty.getByRole('heading')).toHaveText([DESIGN_SESSION]);
    await expect(sessionItem(page, DESIGN_SESSION)).toContainText('9:30 am – 9:55 am · Hall of Ideas F');
    await expect(sessionItem(page, DESIGN_SESSION).locator('.category-chip')).toHaveText(['Design']);
    await expect(sessionItem(page, DESIGN_SESSION).locator('.session-speakers')).toHaveText('Gino Giraffe');
  });

  test('session cards are filled and marked in their category colors', async ({ page }) => {
    const ios = await isIos(page);
    // iOS shows the category through the fill alone, and Material Design adds a 4px leading accent.
    const accentWidth = ios ? '0px' : '4px';
    const cards = [
      [DESIGN_SESSION, 'rgb(237, 231, 246)', 'rgb(103, 58, 183)'],
      ['Workshop: Capacitor Plugins from Scratch', 'rgb(224, 242, 241)', 'rgb(0, 150, 136)'],
      ['Panel: Shipping Cross-Platform Apps at Scale', 'rgb(255, 248, 225)', 'rgb(255, 193, 7)'],
      ['Lunch', 'rgb(255, 243, 224)', 'rgb(255, 152, 0)'],
    ];
    for (const [name, surface, color] of cards) {
      await expect
        .poll(() => cardColors(sessionItem(page, name)), name)
        .toEqual({
          surface,
          accentWidth,
          accentColor: color,
          dot: color,
        });
    }

    // Dark cards share one dark surface and every theme shows the leading accent. The item fades between palettes, so poll.
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveClass(/ion-palette-dark/);
    for (const [name, , color] of cards) {
      await expect
        .poll(() => cardColors(sessionItem(page, name)), name)
        .toEqual({
          surface: 'rgb(30, 30, 30)',
          accentWidth: '4px',
          accentColor: color,
          dot: color,
        });
    }
  });

  test('the share button slides away while scrolling down and comes back when scrolling up', async ({ page }) => {
    const fab = visible(page.locator('ion-fab'));
    const content = visible(page.locator('ion-content'));
    const scrollTo = (top: number) =>
      content.evaluate(
        (el, y) => (el as HTMLElement & { scrollToPoint: (x: number, y: number) => Promise<void> }).scrollToPoint(0, y),
        top,
      );
    await expect(fab).not.toHaveClass(/fab-hidden/);

    await scrollTo(400);
    await expect(fab).toHaveClass(/fab-hidden/);
    await expect(fab).toHaveCSS('opacity', '0');
    await expect(fab).toHaveCSS('pointer-events', 'none');

    await scrollTo(200);
    await expect(fab).not.toHaveClass(/fab-hidden/);
    await expect(fab).toHaveCSS('opacity', '1');
    await expect(button(page, 'Share')).toBeInViewport();
  });

  test('general events like meals and registration have an event badge and no category chip', async ({ page }) => {
    const general = [
      ['Registration and Badge Pickup', 'Registration'],
      ['Lunch', 'Food & Drink'],
      ['Welcome Reception', 'Social Event'],
    ];
    for (const [name, eventType] of general) {
      await expect(sessionItem(page, name)).toHaveClass(/session-card-general/);
      await expect(sessionItem(page, name).locator('.event-badge')).toHaveText([eventType]);
      await expect(sessionItem(page, name).locator('.category-chip')).toHaveCount(0);
    }

    await expect(sessionItem(page, KEYNOTE)).not.toHaveClass(/session-card-general/);
    await expect(sessionItem(page, KEYNOTE).locator('.category-chip')).toHaveText(['Ionic']);
    await expect(sessionItem(page, KEYNOTE).locator('.event-badge')).toHaveCount(0);
  });

  test('the day row lists each day and starts on the first day', async ({ page }) => {
    const dayButtons = visible(page.locator('ion-segment-button'));
    await expect(dayButtons.locator('.day-weekday')).toHaveText(['Tue', 'Wed', 'Thu']);
    await expect(dayButtons.locator('.day-number')).toHaveText(['12', '13', '14']);
    await expect(dayTab(page, 'Tuesday, October 12')).toHaveAttribute('aria-selected', 'true');
    await expect(dayTab(page, 'Wednesday, October 13')).toHaveAttribute('aria-selected', 'false');
    await expect(dayTab(page, 'Thursday, October 14')).toHaveAttribute('aria-selected', 'false');
  });

  test('selecting a day shows the sessions of that day', async ({ page }) => {
    await selectDay(page, 'Wednesday, October 13');

    await expect(sessionLink(page, "Keynote: What's Next for Cross-Platform Development")).toBeVisible();
    await expect(sessionItem(page, "Keynote: What's Next for Cross-Platform Development")).toContainText(
      '9:00 am – 10:00 am',
    );
    await expect(sessionLink(page, 'Getting Started with Ionic')).toBeHidden();
    await expect(visible(page.locator('ion-item-divider')).first()).toHaveText('8:00 am');
    await expect(visible(page.locator('ion-item-sliding'))).toHaveCount(22);

    await selectDay(page, 'Thursday, October 14');

    await expect(visible(page.locator('ion-item-sliding'))).toHaveCount(27);

    await selectDay(page, 'Tuesday, October 12');

    await expect(sessionLink(page, 'Getting Started with Ionic')).toBeVisible();
    await expect(sessionLink(page, "Keynote: What's Next for Cross-Platform Development")).toBeHidden();
    await expect(visible(page.locator('ion-item-sliding'))).toHaveCount(23);
  });

  test('selecting a day scrolls back to the top', async ({ page }) => {
    test.skip(await isIos(page), 'The iOS day row scrolls away with the large title');
    await sessionLink(page, 'Lunch').scrollIntoViewIfNeeded();
    const content = visible(page.locator('ion-content'));
    const scrollTop = () =>
      content.evaluate(
        async (el) =>
          (await (el as HTMLElement & { getScrollElement: () => Promise<HTMLElement> }).getScrollElement()).scrollTop,
      );
    await expect.poll(scrollTop).toBeGreaterThan(0);

    await selectDay(page, 'Thursday, October 14');

    await expect.poll(scrollTop).toBe(0);
  });

  test('filters the sessions by name and restores them when the search is cleared', async ({ page }) => {
    const searchbox = await openSearch(page);
    await searchbox.fill('IONIC');

    const headings = visible(page.locator('ion-item-sliding')).getByRole('heading');
    await expect(headings).toHaveText([
      'Getting Started with Ionic',
      'Modern Angular for Ionic Apps',
      'Modern React Patterns for Ionic Apps',
      'Navigation Patterns in Ionic',
      'TypeScript-First Ionic Vue Apps',
    ]);
    await expect(sessionLink(page, 'Lunch')).toBeHidden();

    await visible(page.getByRole('button', { name: 'reset' })).click();

    await expect(headings).toHaveCount(23);
    await expect(sessionLink(page, 'Lunch')).toBeVisible();
  });

  test('cancelling the search hides the searchbar and shows every session again', async ({ page }) => {
    test.skip(await isIos(page), 'The iOS searchbar stays under the large title and has no Cancel button');
    const searchbox = await openSearch(page);
    const searchbar = visible(page.locator('ion-searchbar'));
    await searchbox.fill('IONIC');
    const headings = visible(page.locator('ion-item-sliding')).getByRole('heading');
    await expect(headings).toHaveCount(5);

    await searchbar.getByRole('button', { name: 'cancel' }).click();

    await expect(searchbar).toHaveCount(0);
    await expect(headings).toHaveCount(23);
  });

  test('shows the empty state when no session matches the search', async ({ page }) => {
    await (await openSearch(page)).fill('no such session');

    await expect(visible(page.getByText('No Sessions Found'))).toBeVisible();
  });

  test('Favorites only shows only favorited sessions', async ({ page }) => {
    await addFavorite(page, KEYNOTE);

    await showFavoritesOnly(page, true);

    await expect(visible(page.locator('ion-item-sliding')).getByRole('heading')).toHaveText([KEYNOTE]);
    await expect(visible(page.locator('ion-item-divider'))).toHaveText(['8:30 am']);

    await showFavoritesOnly(page, false);
    await expect(sessionLink(page, 'Registration and Badge Pickup')).toBeVisible();
  });

  test('Favorites only shows the empty state when there are no favorites', async ({ page }) => {
    await showFavoritesOnly(page, true);

    await expect(visible(page.getByText('No Sessions Found'))).toBeVisible();
    await expect(visible(page.locator('ion-item-sliding'))).toHaveCount(0);
  });

  test('removes a session with its sliding item while Favorites only is on', async ({ page }) => {
    await addFavorite(page, KEYNOTE);
    await showFavoritesOnly(page, true);
    await expect(sessionLink(page, KEYNOTE)).toBeVisible();

    await swipeOpen(page, sessionItem(page, KEYNOTE));
    await sessionItem(page, KEYNOTE).getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(page.getByRole('alertdialog', { name: 'Remove Favorite' })).toBeVisible();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove' }).click();

    await expect(visible(page.getByText('No Sessions Found'))).toBeVisible();
  });

  test('favorite sessions are marked with a star', async ({ page }) => {
    const favoriteStar = (name: string) => sessionItem(page, name).getByRole('img', { name: 'Favorite' });
    await expect(favoriteStar('Registration and Badge Pickup')).toHaveCount(0);

    await addFavorite(page, 'Registration and Badge Pickup');

    await expect(favoriteStar('Registration and Badge Pickup')).toBeVisible();
    await expect(favoriteStar(KEYNOTE)).toHaveCount(0);
  });

  test('the schedule shows which filters are on', async ({ page }) => {
    await addFavorite(page, 'Registration and Badge Pickup');
    await button(page, 'Filter').click();
    const modal = page.locator('ion-modal');
    await modal.getByRole('checkbox', { name: 'Vue' }).click();
    await modal.getByRole('switch', { name: 'Favorites only' }).click();
    await modal.getByRole('button', { name: 'Done' }).click();
    await expect(modal).toBeHidden();
    await expect(visible(page.locator('ion-item-sliding')).getByRole('heading')).toHaveText([
      'Registration and Badge Pickup',
    ]);

    if (await isIos(page)) {
      await button(page, 'Filtered by: Favorites, 6 of 7 Categories').click();
      await expect(modal.getByText('Filter Sessions')).toBeVisible();
      return;
    }

    const favoritesChip = button(page, 'Favorites');
    await expect(favoritesChip).toHaveAttribute('aria-pressed', 'true');
    await favoritesChip.click();
    await expect(favoritesChip).toHaveAttribute('aria-pressed', 'false');
    await expect(visible(page.locator('ion-item-sliding'))).toHaveCount(21);

    await button(page, '6 of 7 Categories').click();
    await expect(modal.getByText('Filter Sessions')).toBeVisible();
  });

  test('the filter lists General and the categories alphabetically, under Categories', async ({ page }) => {
    await button(page, 'Filter').click();
    const modal = page.locator('ion-modal');
    await expect(modal.getByText('Filter Sessions')).toBeVisible();

    await expect(modal.locator('ion-list-header').filter({ hasText: 'Categories' })).toBeVisible();
    await expect(modal.getByRole('checkbox')).toHaveText([
      'Angular',
      'Community',
      'Design',
      'General',
      'Ionic',
      'React',
      'Tooling',
      'Vue',
    ]);
    await expect(modal.locator('ion-item[data-category]').nth(3)).toHaveAttribute('data-category', 'general');
    await expect(modal.getByRole('checkbox', { name: 'General' })).toBeChecked();
    // Every category, General included, shows a 12px dot in its color and no icon.
    await expect(visible(modal.locator('ion-item[data-category] .category-dot'))).toHaveCount(8);
    await expect(modal.locator('ion-item[data-category] ion-icon')).toHaveCount(0);
    const dot = (category: string) => modal.locator(`ion-item[data-category="${category}"] .category-dot`);
    await expect(dot('general')).toHaveCSS('width', '12px');
    await expect(dot('general')).toHaveCSS('height', '12px');
    const colors = {
      angular: 'rgb(172, 40, 43)',
      community: 'rgb(255, 193, 7)',
      design: 'rgb(103, 58, 183)',
      general: 'rgb(255, 152, 0)',
      react: 'rgb(97, 218, 251)',
      tooling: 'rgb(0, 150, 136)',
      vue: 'rgb(66, 184, 131)',
    };
    for (const [category, color] of Object.entries(colors)) {
      await expect(dot(category)).toHaveCSS('background-color', color);
    }
    // The dots line up under the Favorites star, which sits differently in each mode.
    const [start, end] = (await isIos(page)) ? ['7px', '23px'] : ['6px', '38px'];
    await expect(dot('general')).toHaveCSS('margin-inline-start', start);
    await expect(dot('general')).toHaveCSS('margin-inline-end', end);
  });

  test('excluding General hides the general events and includes them again', async ({ page }) => {
    await button(page, 'Filter').click();
    const modal = page.locator('ion-modal');
    await modal.getByRole('checkbox', { name: 'General' }).click();
    await modal.getByRole('button', { name: 'Done' }).click();
    await expect(modal).toBeHidden();

    for (const name of ['Registration and Badge Pickup', 'Coffee Break', 'Lunch', 'Welcome Reception']) {
      await expect(sessionLink(page, name)).toHaveCount(0);
    }
    await expect(sessionLink(page, KEYNOTE)).toBeVisible();
    await expect(visible(page.locator('ion-item-sliding'))).toHaveCount(19);
    if (await isIos(page)) {
      await expect(button(page, 'Filtered by: No General')).toBeVisible();
    } else {
      await expect(button(page, 'No General')).toBeVisible();
    }

    await button(page, 'Filter').click();
    await expect(modal.getByRole('checkbox', { name: 'General' })).not.toBeChecked();
    await modal.getByRole('checkbox', { name: 'General' }).click();
    await modal.getByRole('button', { name: 'Done' }).click();
    await expect(modal).toBeHidden();

    await expect(sessionLink(page, 'Registration and Badge Pickup')).toBeVisible();
    await expect(visible(page.locator('ion-item-sliding'))).toHaveCount(23);
    await expect(button(page, 'No General')).toHaveCount(0);
  });

  test('the filter summary notes No General alongside the shown categories', async ({ page }) => {
    await button(page, 'Filter').click();
    const modal = page.locator('ion-modal');
    await modal.getByRole('checkbox', { name: 'General' }).click();
    await modal.getByRole('checkbox', { name: 'Vue' }).click();
    await modal.getByRole('button', { name: 'Done' }).click();
    await expect(modal).toBeHidden();

    if (await isIos(page)) {
      await expect(button(page, 'Filtered by: 6 of 7 Categories, No General')).toBeVisible();
    } else {
      await expect(button(page, '6 of 7 Categories, No General')).toBeVisible();
    }
  });

  test('the filter modal can exclude a category and include it again while general events stay', async ({ page }) => {
    await button(page, 'Filter').click();
    const modal = page.locator('ion-modal');
    await expect(modal.getByText('Filter Sessions')).toBeVisible();
    await expect(modal.getByRole('checkbox', { name: 'Community' })).toBeChecked();

    await modal.getByRole('checkbox', { name: 'Community' }).click();
    await modal.getByRole('button', { name: 'Done' }).click();
    await expect(modal).toBeHidden();

    await expect(sessionLink(page, 'Panel: Shipping Cross-Platform Apps at Scale')).toBeHidden();
    // General events have no category, so excluding a category never hides them.
    await expect(sessionLink(page, 'Registration and Badge Pickup')).toBeVisible();
    await expect(sessionLink(page, 'Lunch')).toBeVisible();
    await expect(sessionLink(page, 'Welcome Reception')).toBeVisible();
    await expect(sessionLink(page, 'Getting Started with Ionic')).toBeVisible();
    await expect(visible(page.locator('ion-item-sliding'))).toHaveCount(22);

    await button(page, 'Filter').click();
    await expect(modal.getByRole('checkbox', { name: 'Community' })).not.toBeChecked();
    await modal.getByRole('checkbox', { name: 'Community' }).click();
    await expect(modal.getByRole('checkbox', { name: 'Community' })).toBeChecked();
    await modal.getByRole('button', { name: 'Done' }).click();
    await expect(modal).toBeHidden();

    await expect(sessionLink(page, 'Panel: Shipping Cross-Platform Apps at Scale')).toBeVisible();
    await expect(visible(page.locator('ion-item-sliding'))).toHaveCount(23);
  });

  test('deselecting every category in the filter modal empties the schedule', async ({ page }) => {
    await button(page, 'Filter').click();
    const modal = page.locator('ion-modal');
    await modal.getByRole('button', { name: 'Deselect All' }).click();
    await expect(modal.getByRole('checkbox', { name: 'General' })).not.toBeChecked();
    await modal.getByRole('button', { name: 'Done' }).click();
    await expect(modal).toBeHidden();

    // General events are deselected too, so nothing is left.
    await expect(visible(page.locator('ion-item-sliding'))).toHaveCount(0);
    await expect(visible(page.getByText('No Sessions Found'))).toBeVisible();
  });

  test('closing the filter without Done keeps the filter', async ({ page }) => {
    await button(page, 'Filter').click();
    const modal = page.locator('ion-modal');
    await modal.getByRole('checkbox', { name: 'Community' }).click();
    await expect(modal.getByRole('checkbox', { name: 'Community' })).not.toBeChecked();
    await modal.getByRole('switch', { name: 'Favorites only' }).click();

    // Escape closes the modal the way swiping the card down or tapping the backdrop does.
    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();

    await expect(visible(page.locator('ion-item-sliding'))).toHaveCount(23);
    await button(page, 'Filter').click();
    await expect(modal.getByRole('checkbox', { name: 'Community' })).toBeChecked();
    await expect(modal.getByRole('switch', { name: 'Favorites only' })).not.toBeChecked();
  });

  test('the filter toolbar buttons keep their casing', async ({ page }) => {
    test.skip(await isIos(page), 'Only Material Design uppercases button text');
    await button(page, 'Filter').click();
    const modal = page.locator('ion-modal');

    // Material Design uppercases button text, and the filter's toolbar buttons opt out of that.
    for (const name of ['Reset', 'Done', 'Deselect All', 'Select All']) {
      await expect(modal.getByRole('button', { name, exact: true })).toHaveCSS('text-transform', 'capitalize');
    }
  });

  test('Select All in the filter modal brings the sessions back after Deselect All', async ({ page }) => {
    await button(page, 'Filter').click();
    const modal = page.locator('ion-modal');
    await modal.getByRole('button', { name: 'Deselect All' }).click();
    await modal.getByRole('button', { name: 'Done' }).click();
    await expect(modal).toBeHidden();
    await expect(visible(page.locator('ion-item-sliding'))).toHaveCount(0);

    await button(page, 'Filter').click();
    await expect(modal.getByRole('checkbox', { checked: true })).toHaveCount(0);
    await modal.getByRole('button', { name: 'Select All', exact: true }).click();
    await expect(modal.getByRole('checkbox', { checked: false })).toHaveCount(0);
    await modal.getByRole('button', { name: 'Done' }).click();
    await expect(modal).toBeHidden();

    await expect(visible(page.locator('ion-item-sliding'))).toHaveCount(23);
  });

  test('Reset in the filter deselects every category and turns off Favorites only', async ({ page }) => {
    test.skip(await isIos(page), 'iOS shows Cancel instead of Reset');
    await button(page, 'Filter').click();
    const modal = page.locator('ion-modal');
    const favoritesOnly = modal.getByRole('switch', { name: 'Favorites only' });
    await favoritesOnly.click();
    await expect(favoritesOnly).toBeChecked();
    await modal.getByRole('button', { name: 'Reset' }).click();
    await expect(modal.getByRole('checkbox', { checked: true })).toHaveCount(0);
    await expect(favoritesOnly).not.toBeChecked();

    await modal.getByRole('checkbox', { name: 'Tooling' }).click();
    await modal.getByRole('button', { name: 'Done' }).click();
    await expect(modal).toBeHidden();

    // Reset deselected General too, so only the Tooling sessions are left.
    await expect(visible(page.locator('ion-item-sliding')).getByRole('heading')).toHaveText([
      'Workshop: Capacitor Plugins from Scratch',
      'Debugging on Real Devices',
      'Native Device Features with Capacitor',
    ]);

    // Including General again brings the general events back alongside the Tooling sessions.
    await button(page, 'Filter').click();
    await modal.getByRole('checkbox', { name: 'General' }).click();
    await modal.getByRole('button', { name: 'Done' }).click();
    await expect(modal).toBeHidden();

    await expect(visible(page.locator('ion-item-sliding')).getByRole('heading')).toHaveText([
      'Registration and Badge Pickup',
      'Workshop: Capacitor Plugins from Scratch',
      'Lunch',
      'Debugging on Real Devices',
      'Coffee Break',
      'Native Device Features with Capacitor',
      'Welcome Reception',
    ]);
  });

  test('Cancel in the filter closes it without applying the changes', async ({ page }) => {
    test.skip(!(await isIos(page)), 'Material Design shows Reset instead of Cancel');
    await button(page, 'Filter').click();
    const modal = page.locator('ion-modal');
    await modal.getByRole('checkbox', { name: 'Community' }).click();
    await expect(modal.getByRole('checkbox', { name: 'Community' })).not.toBeChecked();
    await modal.getByRole('switch', { name: 'Favorites only' }).click();

    await modal.getByRole('button', { name: 'Cancel' }).click();
    await expect(modal).toBeHidden();

    await expect(sessionLink(page, 'Registration and Badge Pickup')).toBeVisible();
    await expect(visible(page.locator('ion-item-sliding'))).toHaveCount(23);

    await button(page, 'Filter').click();
    await expect(modal.getByRole('checkbox', { name: 'Community' })).toBeChecked();
    await expect(modal.getByRole('switch', { name: 'Favorites only' })).not.toBeChecked();
  });

  test('search and the category filter combine', async ({ page }) => {
    await selectDay(page, 'Thursday, October 14');
    await button(page, 'Filter').click();
    const modal = page.locator('ion-modal');
    await modal.getByRole('checkbox', { name: 'Ionic' }).click();
    await modal.getByRole('button', { name: 'Done' }).click();
    await expect(modal).toBeHidden();

    await (await openSearch(page)).fill('ionic');

    // Only the sessions whose name contains "ionic" and that are outside the Ionic category are left.
    const headings = visible(page.locator('ion-item-sliding')).getByRole('heading');
    await expect(headings).toHaveText([
      'The Evolution of Ionicons',
      'Real-Time Features in Ionic Vue',
      'Panel: Ask the Ionic Team',
      'Resilient HTTP in Ionic Angular Apps',
      'Data Fetching and Caching in Ionic React',
      'Sharing Code Between Vue Web and Ionic Apps',
    ]);
    await expect(sessionLink(page, 'Upgrading Ionic Apps with Confidence')).toBeHidden();
    await expect(sessionLink(page, 'Breakfast')).toBeHidden();

    // Clearing the search keeps the category filter.
    await visible(page.getByRole('button', { name: 'reset' })).click();

    await expect(headings).toHaveCount(21);
    await expect(sessionLink(page, 'Breakfast')).toBeVisible();
    await expect(sessionLink(page, 'Upgrading Ionic Apps with Confidence')).toBeHidden();
  });

  test('search and Favorites only combine', async ({ page }) => {
    await addFavorite(page, KEYNOTE);
    await addFavorite(page, 'Registration and Badge Pickup');
    await showFavoritesOnly(page, true);

    await (await openSearch(page)).fill('keynote');

    await expect(visible(page.locator('ion-item-sliding')).getByRole('heading')).toHaveText([KEYNOTE]);
  });

  test('favoriting a session that is already a favorite offers to remove it', async ({ page }) => {
    await addFavorite(page, KEYNOTE);

    await swipeOpen(page, sessionItem(page, KEYNOTE));
    await sessionItem(page, KEYNOTE).getByRole('button', { name: 'Favorite', exact: true }).click();
    const alert = page.getByRole('alertdialog', { name: 'Favorite already added' });
    await expect(alert).toContainText('Would you like to remove this session from your favorites?');
    await alert.getByRole('button', { name: 'Cancel' }).click();
    await expect(alert).toBeHidden();

    // Cancel keeps the favorite.
    await showFavoritesOnly(page, true);
    await expect(visible(page.locator('ion-item-sliding')).getByRole('heading')).toHaveText([KEYNOTE]);

    await showFavoritesOnly(page, false);
    await swipeOpen(page, sessionItem(page, KEYNOTE));
    await sessionItem(page, KEYNOTE).getByRole('button', { name: 'Favorite', exact: true }).click();
    await alert.getByRole('button', { name: 'Remove' }).click();
    await expect(alert).toBeHidden();

    await showFavoritesOnly(page, true);
    await expect(visible(page.getByText('No Sessions Found'))).toBeVisible();
  });

  test('the icon-only buttons have accessible names', async ({ page }) => {
    if (await isIos(page)) {
      // iOS shows the searchbar under the large title instead of a Search button.
      await expect(button(page, 'Search')).toHaveCount(0);
      await expect(visible(page.getByRole('searchbox'))).toBeVisible();
    } else {
      await expect(button(page, 'Search')).toBeVisible();
    }
    await expect(button(page, 'Filter')).toBeVisible();
    await expect(button(page, 'Share')).toBeVisible();
  });

  test('the share button opens the social share buttons', async ({ page }) => {
    const networks = ['Vimeo', 'Instagram', 'X', 'Facebook'];
    for (const name of networks) {
      await expect(button(page, name)).toHaveCount(0);
    }

    await button(page, 'Share').click();

    for (const name of networks) {
      await expect(button(page, name)).toBeVisible();
    }
    // The loading indicator only stays up for one second, so record its message when it opens.
    await page.evaluate(() => {
      document.addEventListener(
        'ionLoadingWillPresent',
        (event) => {
          document.body.dataset.loadingMessage = (event.target as HTMLElement & { message: string }).message;
        },
        { once: true },
      );
    });
    await button(page, 'Vimeo').click();

    await expect(page.locator('body')).toHaveAttribute('data-loading-message', 'Posting to Vimeo');
  });

  test('the posting message shows for one second', async ({ page }) => {
    await button(page, 'Share').click();
    // Record the duration the loading indicator is given and how long it stays open.
    const timing = page.evaluate(
      () =>
        new Promise<{ duration: number; shownFor: number }>((resolve) => {
          document.addEventListener(
            'ionLoadingDidPresent',
            (presented) => {
              const shownAt = performance.now();
              const { duration } = presented.target as HTMLElement & { duration: number };
              document.addEventListener(
                'ionLoadingDidDismiss',
                () => resolve({ duration, shownFor: performance.now() - shownAt }),
                { once: true },
              );
            },
            { once: true },
          );
        }),
    );
    await button(page, 'Vimeo').click();

    const { duration, shownFor } = await timing;
    expect(duration).toBe(1000);
    // It closes itself once the duration is up, plus the time its leave animation takes.
    expect(shownFor).toBeGreaterThanOrEqual(1000);
    expect(shownFor).toBeLessThan(2000);
  });
});
