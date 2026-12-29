import type { Page } from '@playwright/test';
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

test.beforeEach(async ({ page }) => {
  await openSchedule(page);
});

test.describe('Schedule', () => {
  test('lists the sessions grouped by time', async ({ page }) => {
    const groups = visible(page.locator('ion-item-group'));
    await expect(groups.locator('ion-item-divider')).toHaveText([
      '8:00 am',
      '9:15 am',
      '10:00 am',
      '11:00 am',
      '12:00 pm',
      '1:00 pm',
      '2:00 pm',
      '3:00 pm',
    ]);

    const nineFifteen = groups.filter({ hasText: '9:15 am' });
    await expect(nineFifteen.getByRole('heading')).toHaveText([
      'University of Ionic',
      'Getting Started with Ionic',
      'Ionic Tooling',
    ]);
    await expect(sessionItem(page, 'Getting Started with Ionic')).toContainText('9:30 am — 9:45 am: Hall 2');
  });

  test('the day row lists each day and starts on the first day', async ({ page }) => {
    await expect(visible(page.locator('ion-segment-button'))).toHaveText(['Wed 15', 'Thu 16', 'Fri 17']);
    await expect(dayTab(page, 'Wednesday, May 15')).toHaveAttribute('aria-selected', 'true');
    await expect(dayTab(page, 'Thursday, May 16')).toHaveAttribute('aria-selected', 'false');
    await expect(dayTab(page, 'Friday, May 17')).toHaveAttribute('aria-selected', 'false');
  });

  test('selecting a day shows the sessions of that day', async ({ page }) => {
    await selectDay(page, 'Thursday, May 16');

    await expect(sessionLink(page, 'Keynote: The Future of Ionic')).toBeVisible();
    await expect(sessionItem(page, 'Keynote: The Future of Ionic')).toContainText('9:00 am — 9:45 am');
    await expect(sessionLink(page, 'Getting Started with Ionic')).toBeHidden();
    await expect(visible(page.locator('ion-item-divider')).first()).toHaveText('8:00 am');

    await selectDay(page, 'Wednesday, May 15');

    await expect(sessionLink(page, 'Getting Started with Ionic')).toBeVisible();
    await expect(sessionLink(page, 'Keynote: The Future of Ionic')).toBeHidden();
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

    await selectDay(page, 'Friday, May 17');

    await expect.poll(scrollTop).toBe(0);
  });

  test('filters the sessions by name and restores them when the search is cleared', async ({ page }) => {
    const searchbox = await openSearch(page);
    await searchbox.fill('VUE');

    const headings = visible(page.locator('ion-item-sliding')).getByRole('heading');
    await expect(headings).toHaveText(["What's New in Vue", 'Building with Ionic and Vue']);
    await expect(sessionLink(page, 'Breakfast')).toBeHidden();

    await visible(page.getByRole('button', { name: 'reset' })).click();

    await expect(headings).toHaveCount(20);
    await expect(sessionLink(page, 'Breakfast')).toBeVisible();
  });

  test('cancelling the search hides the searchbar and shows every session again', async ({ page }) => {
    test.skip(await isIos(page), 'The iOS searchbar stays under the large title and has no Cancel button');
    const searchbox = await openSearch(page);
    const searchbar = visible(page.locator('ion-searchbar'));
    await searchbox.fill('VUE');
    const headings = visible(page.locator('ion-item-sliding')).getByRole('heading');
    await expect(headings).toHaveCount(2);

    await searchbar.getByRole('button', { name: 'cancel' }).click();

    await expect(searchbar).toHaveCount(0);
    await expect(headings).toHaveCount(20);
  });

  test('shows the empty state when no session matches the search', async ({ page }) => {
    await (await openSearch(page)).fill('no such session');

    await expect(visible(page.getByText('No Sessions Found'))).toBeVisible();
  });

  test('Favorites only shows only favorited sessions', async ({ page }) => {
    await addFavorite(page, 'Ionic Tooling');

    await showFavoritesOnly(page, true);

    await expect(visible(page.locator('ion-item-sliding')).getByRole('heading')).toHaveText(['Ionic Tooling']);
    await expect(visible(page.locator('ion-item-divider'))).toHaveText(['9:15 am']);

    await showFavoritesOnly(page, false);
    await expect(sessionLink(page, 'Breakfast')).toBeVisible();
  });

  test('Favorites only shows the empty state when there are no favorites', async ({ page }) => {
    await showFavoritesOnly(page, true);

    await expect(visible(page.getByText('No Sessions Found'))).toBeVisible();
    await expect(visible(page.locator('ion-item-sliding'))).toHaveCount(0);
  });

  test('removes a session with its sliding item while Favorites only is on', async ({ page }) => {
    await addFavorite(page, 'Ionic Tooling');
    await showFavoritesOnly(page, true);
    await expect(sessionLink(page, 'Ionic Tooling')).toBeVisible();

    await swipeOpen(page, sessionItem(page, 'Ionic Tooling'));
    await sessionItem(page, 'Ionic Tooling').getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(page.getByRole('alertdialog', { name: 'Remove Favorite' })).toBeVisible();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove' }).click();

    await expect(visible(page.getByText('No Sessions Found'))).toBeVisible();
  });

  test('favorite sessions are marked with a star', async ({ page }) => {
    const favoriteStar = (name: string) => sessionItem(page, name).getByRole('img', { name: 'Favorite' });
    await expect(favoriteStar('Breakfast')).toHaveCount(0);

    await addFavorite(page, 'Breakfast');

    await expect(favoriteStar('Breakfast')).toBeVisible();
    await expect(favoriteStar('Ionic Tooling')).toHaveCount(0);
  });

  test('the schedule shows which filters are on', async ({ page }) => {
    await addFavorite(page, 'Breakfast');
    await button(page, 'Filter').click();
    const modal = page.locator('ion-modal');
    await modal.getByRole('checkbox', { name: 'Vue' }).click();
    await modal.getByRole('switch', { name: 'Favorites only' }).click();
    await modal.getByRole('button', { name: 'Done' }).click();
    await expect(modal).toBeHidden();
    await expect(visible(page.locator('ion-item-sliding')).getByRole('heading')).toHaveText(['Breakfast']);

    if (await isIos(page)) {
      await button(page, 'Filtered by: Favorites, 9 of 10 Tracks').click();
      await expect(modal.getByText('Filter Sessions')).toBeVisible();
      return;
    }

    const favoritesChip = button(page, 'Favorites');
    await expect(favoritesChip).toHaveAttribute('aria-pressed', 'true');
    await favoritesChip.click();
    await expect(favoritesChip).toHaveAttribute('aria-pressed', 'false');
    await expect(visible(page.locator('ion-item-sliding'))).toHaveCount(18);

    await button(page, '9 of 10 Tracks').click();
    await expect(modal.getByText('Filter Sessions')).toBeVisible();
  });

  test('the filter modal can exclude a track and include it again', async ({ page }) => {
    await button(page, 'Filter').click();
    const modal = page.locator('ion-modal');
    await expect(modal.getByText('Filter Sessions')).toBeVisible();
    await expect(modal.getByRole('checkbox', { name: 'Food' })).toBeChecked();

    await modal.getByRole('checkbox', { name: 'Food' }).click();
    await modal.getByRole('button', { name: 'Done' }).click();
    await expect(modal).toBeHidden();

    await expect(sessionLink(page, 'Breakfast')).toBeHidden();
    await expect(sessionLink(page, 'Lunch')).toBeHidden();
    await expect(sessionLink(page, 'Ionic Tooling')).toBeVisible();
    await expect(visible(page.locator('ion-item-sliding'))).toHaveCount(18);

    await button(page, 'Filter').click();
    await expect(modal.getByRole('checkbox', { name: 'Food' })).not.toBeChecked();
    await modal.getByRole('checkbox', { name: 'Food' }).click();
    await expect(modal.getByRole('checkbox', { name: 'Food' })).toBeChecked();
    await modal.getByRole('button', { name: 'Done' }).click();
    await expect(modal).toBeHidden();

    await expect(sessionLink(page, 'Breakfast')).toBeVisible();
    await expect(sessionLink(page, 'Lunch')).toBeVisible();
    await expect(visible(page.locator('ion-item-sliding'))).toHaveCount(20);
  });

  test('deselecting every track in the filter modal shows no sessions', async ({ page }) => {
    await button(page, 'Filter').click();
    const modal = page.locator('ion-modal');
    await modal.getByRole('button', { name: 'Deselect All' }).click();
    await modal.getByRole('button', { name: 'Done' }).click();
    await expect(modal).toBeHidden();

    await expect(visible(page.getByText('No Sessions Found'))).toBeVisible();
  });

  test('closing the filter without Done keeps the filter', async ({ page }) => {
    await button(page, 'Filter').click();
    const modal = page.locator('ion-modal');
    await modal.getByRole('checkbox', { name: 'Food' }).click();
    await expect(modal.getByRole('checkbox', { name: 'Food' })).not.toBeChecked();
    await modal.getByRole('switch', { name: 'Favorites only' }).click();

    // Escape closes the modal the way swiping the card down or tapping the backdrop does.
    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();

    await expect(visible(page.locator('ion-item-sliding'))).toHaveCount(20);
    await button(page, 'Filter').click();
    await expect(modal.getByRole('checkbox', { name: 'Food' })).toBeChecked();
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
    await expect(visible(page.getByText('No Sessions Found'))).toBeVisible();

    await button(page, 'Filter').click();
    await expect(modal.getByRole('checkbox', { checked: true })).toHaveCount(0);
    await modal.getByRole('button', { name: 'Select All', exact: true }).click();
    await expect(modal.getByRole('checkbox', { checked: false })).toHaveCount(0);
    await modal.getByRole('button', { name: 'Done' }).click();
    await expect(modal).toBeHidden();

    await expect(visible(page.locator('ion-item-sliding'))).toHaveCount(20);
    await expect(visible(page.getByText('No Sessions Found'))).toBeHidden();
  });

  test('Reset in the filter deselects every track and turns off Favorites only', async ({ page }) => {
    test.skip(await isIos(page), 'iOS shows Cancel instead of Reset');
    await button(page, 'Filter').click();
    const modal = page.locator('ion-modal');
    const favoritesOnly = modal.getByRole('switch', { name: 'Favorites only' });
    await favoritesOnly.click();
    await expect(favoritesOnly).toBeChecked();
    await modal.getByRole('button', { name: 'Reset' }).click();
    await expect(modal.getByRole('checkbox', { checked: true })).toHaveCount(0);
    await expect(favoritesOnly).not.toBeChecked();

    await modal.getByRole('checkbox', { name: 'Workshop' }).click();
    await modal.getByRole('button', { name: 'Done' }).click();
    await expect(modal).toBeHidden();

    await expect(visible(page.locator('ion-item-sliding'))).toHaveCount(1);
    await expect(sessionLink(page, 'Ionic Workshop')).toBeVisible();
  });

  test('Cancel in the filter closes it without applying the changes', async ({ page }) => {
    test.skip(!(await isIos(page)), 'Material Design shows Reset instead of Cancel');
    await button(page, 'Filter').click();
    const modal = page.locator('ion-modal');
    await modal.getByRole('checkbox', { name: 'Food' }).click();
    await expect(modal.getByRole('checkbox', { name: 'Food' })).not.toBeChecked();
    await modal.getByRole('switch', { name: 'Favorites only' }).click();

    await modal.getByRole('button', { name: 'Cancel' }).click();
    await expect(modal).toBeHidden();

    await expect(sessionLink(page, 'Breakfast')).toBeVisible();
    await expect(visible(page.locator('ion-item-sliding'))).toHaveCount(20);

    await button(page, 'Filter').click();
    await expect(modal.getByRole('checkbox', { name: 'Food' })).toBeChecked();
    await expect(modal.getByRole('switch', { name: 'Favorites only' })).not.toBeChecked();
  });

  test('search and the track filter combine', async ({ page }) => {
    await button(page, 'Filter').click();
    const modal = page.locator('ion-modal');
    await modal.getByRole('checkbox', { name: 'Ionic' }).click();
    await modal.getByRole('button', { name: 'Done' }).click();
    await expect(modal).toBeHidden();

    await (await openSearch(page)).fill('ionic');

    // Only the sessions whose name contains "ionic" and that are outside the Ionic track are left.
    const headings = visible(page.locator('ion-item-sliding')).getByRole('heading');
    await expect(headings).toHaveCount(12);
    await expect(sessionLink(page, 'Ionic Tooling')).toBeVisible();
    await expect(sessionLink(page, 'Getting Started with Ionic')).toBeHidden();
    await expect(sessionLink(page, 'Breakfast')).toBeHidden();

    // Clearing the search keeps the track filter.
    await visible(page.getByRole('button', { name: 'reset' })).click();

    await expect(headings).toHaveCount(17);
    await expect(sessionLink(page, 'Breakfast')).toBeVisible();
    await expect(sessionLink(page, 'Getting Started with Ionic')).toBeHidden();
  });

  test('search and Favorites only combine', async ({ page }) => {
    await addFavorite(page, 'Ionic Tooling');
    await addFavorite(page, 'Breakfast');
    await showFavoritesOnly(page, true);

    await (await openSearch(page)).fill('ionic');

    await expect(visible(page.locator('ion-item-sliding')).getByRole('heading')).toHaveText(['Ionic Tooling']);
  });

  test('favoriting a session that is already a favorite offers to remove it', async ({ page }) => {
    await addFavorite(page, 'Ionic Tooling');

    await swipeOpen(page, sessionItem(page, 'Ionic Tooling'));
    await sessionItem(page, 'Ionic Tooling').getByRole('button', { name: 'Favorite', exact: true }).click();
    const alert = page.getByRole('alertdialog', { name: 'Favorite already added' });
    await expect(alert).toContainText('Would you like to remove this session from your favorites?');
    await alert.getByRole('button', { name: 'Cancel' }).click();
    await expect(alert).toBeHidden();

    // Cancel keeps the favorite.
    await showFavoritesOnly(page, true);
    await expect(visible(page.locator('ion-item-sliding')).getByRole('heading')).toHaveText(['Ionic Tooling']);

    await showFavoritesOnly(page, false);
    await swipeOpen(page, sessionItem(page, 'Ionic Tooling'));
    await sessionItem(page, 'Ionic Tooling').getByRole('button', { name: 'Favorite', exact: true }).click();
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
    const networks = ['Vimeo', 'Instagram', 'Twitter', 'Facebook'];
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
