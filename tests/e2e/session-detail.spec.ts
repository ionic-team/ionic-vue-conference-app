import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

import {
  backButton,
  button,
  DATA_TIMEOUT,
  openSchedule,
  selectDay,
  sessionItem,
  sessionLink,
  showFavoritesOnly,
  tabPage,
  visible,
  visibleTitle,
} from './helpers';

// The outgoing schedule can still be visible mid-transition, so scope to the session's own page.
const sessionPage = (page: Page, name: string) =>
  tabPage(page).filter({ has: page.getByRole('heading', { name, level: 1 }) });

const openSession = async (page: Page, name: string): Promise<void> => {
  await sessionLink(page, name).click();
  await expect(sessionPage(page, name)).toBeVisible();
};

const goBackToSchedule = async (page: Page): Promise<void> => {
  await backButton(page).click();
  await expect(page).toHaveURL(/\/tabs\/schedule$/);
};

interface DataSession {
  id: string;
  name: string;
  location: string;
  description: string;
  categories: string[];
  eventType?: string;
}

// Every session in the conference data the app loads.
const allSessions = (
  JSON.parse(readFileSync(new URL('../../public/data/data.json', import.meta.url), 'utf8')) as {
    schedule: { groups: { sessions: DataSession[] }[] }[];
  }
).schedule.flatMap((day) => day.groups.flatMap((group) => group.sessions));

// A session on the first day that is neither a meal nor a break.
const KEYNOTE = 'Keynote: Building for Every Platform';

test.beforeEach(async ({ page }) => {
  await openSchedule(page);
});

test.describe('Session detail', () => {
  test('shows the session title, category, time and location', async ({ page }) => {
    await openSession(page, 'Getting Started with Ionic');

    await expect(page).toHaveURL(/\/tabs\/schedule\/session\/6$/);
    const content = sessionPage(page, 'Getting Started with Ionic').locator('ion-content');
    await expect(content.locator('.category-chip')).toHaveText(['Ionic']);
    await expect(content).toContainText('Tuesday, October 12');
    await expect(content).toContainText('10:00 am – 10:45 am');
    await expect(content).toContainText('Lecture Hall');
  });

  test('shows the Tuesday design session from 9:30 to 9:55 am as a 25-minute session', async ({ page }) => {
    const name = 'Designing Cross-Platform Experiences That Feel Native';
    await openSession(page, name);

    await expect(page).toHaveURL(/\/tabs\/schedule\/session\/75$/);
    const content = sessionPage(page, name).locator('ion-content');
    await expect(content.locator('.category-chip')).toHaveText(['Design']);
    await expect(content.locator('.date-tile')).toHaveText(/Oct\s*12/);
    await expect(content.locator('.session-date')).toHaveText('Tuesday, October 12');
    await expect(content.locator('.session-time')).toHaveText('9:30 am – 9:55 am');
    await expect(content.locator('.session-duration')).toHaveText('25-minute session');
    await expect(content.locator('.session-location')).toHaveText('Hall of Ideas F');
    await expect(content.locator('ion-item').getByRole('heading')).toHaveText(['Gino Giraffe']);
  });

  test('a general event shows its event badge instead of a category chip', async ({ page }) => {
    await openSession(page, 'Lunch');

    const content = sessionPage(page, 'Lunch').locator('ion-content');
    await expect(content).toContainText('Tuesday, October 12');
    await expect(content.locator('.event-badge')).toHaveText(['Food & Drink']);
    await expect(content.locator('.category-chip')).toHaveCount(0);
  });

  test('lists the session speakers and opens one in the schedule tab', async ({ page }) => {
    await openSession(page, 'Getting Started with Ionic');

    const speaker = sessionPage(page, 'Getting Started with Ionic')
      .locator('ion-item')
      .filter({ hasText: 'Karl Kitten' });
    await expect(speaker).toBeVisible();
    await speaker.click();

    await expect(page).toHaveURL(/\/tabs\/schedule\/speaker\/\d+$/);
    const speakerPage = tabPage(page).filter({ has: page.getByRole('heading', { name: 'Karl Kitten', level: 2 }) });
    await expect(speakerPage).toBeVisible();

    // The session page is still visible while the speaker page animates in, so use the speaker page back button.
    await speakerPage.getByRole('button', { name: /^back$/i }).click();

    await expect(page).toHaveURL(/\/tabs\/schedule\/session\/6$/);
  });

  test('shows the day of a session on a later day', async ({ page }) => {
    await selectDay(page, 'Wednesday, October 13');
    await openSession(page, "Keynote: What's Next for Cross-Platform Development");

    await expect(page).toHaveURL(/\/tabs\/schedule\/session\/27$/);
    const content = sessionPage(page, "Keynote: What's Next for Cross-Platform Development").locator('ion-content');
    await expect(content).toContainText('Wednesday, October 13');
    await expect(content).toContainText('9:00 am – 10:00 am');
  });

  test('the favorite and share buttons have accessible names', async ({ page }) => {
    await openSession(page, KEYNOTE);

    const detail = sessionPage(page, KEYNOTE);
    await expect(button(detail, 'Add favorite')).toBeVisible();
    await expect(button(detail, 'Share')).toBeVisible();
  });

  test('the share button opens the share options', async ({ page }) => {
    await openSession(page, KEYNOTE);

    await button(sessionPage(page, KEYNOTE), 'Share').click();

    const sheet = page.getByRole('dialog', { name: `Share ${KEYNOTE}` });
    await expect(sheet.getByRole('button')).toHaveText(['Copy Link', 'Share via ...', 'Cancel']);
    await sheet.getByRole('button', { name: 'Cancel' }).click();
    await expect(sheet).toHaveCount(0);
  });

  test('Copy Link in the share sheet copies the session link', async ({ context, page }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await openSession(page, KEYNOTE);

    await button(sessionPage(page, KEYNOTE), 'Share').click();
    const sheet = page.getByRole('dialog', { name: `Share ${KEYNOTE}` });
    await sheet.getByRole('button', { name: 'Copy Link' }).click();

    await expect(sheet).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(page.url());
  });

  test('opens a session from a direct link', async ({ page }) => {
    await page.goto('/tabs/schedule/session/51');

    await expect(sessionPage(page, 'The Evolution of Ionicons')).toContainText('Hall of Ideas F', {
      timeout: DATA_TIMEOUT,
    });
  });

  test('every session opens from a direct link with its title, badge, location and description', async ({ page }) => {
    // One page load per session, so allow more time than a single test needs.
    test.setTimeout(240_000);
    expect(allSessions.length).toBeGreaterThan(0);

    for (const session of allSessions) {
      await page.goto(`/tabs/schedule/session/${session.id}`);

      const detail = sessionPage(page, session.name);
      await expect(detail, `session ${session.id}`).toBeVisible({ timeout: DATA_TIMEOUT });
      await expect(detail.locator('.session-location'), `session ${session.id}`).toHaveText(session.location);
      await expect(detail.locator('.description'), `session ${session.id}`).toHaveText(session.description);
      const label = `session ${session.id}`;
      if (session.categories.length) {
        await expect(detail.locator('.category-chip'), label).toHaveText(session.categories);
        await expect(detail.locator('.event-badge'), label).toHaveCount(0);
      } else {
        await expect(detail.locator('.event-badge'), label).toHaveText([session.eventType ?? '']);
        await expect(detail.locator('.category-chip'), label).toHaveCount(0);
      }
    }
  });

  test('the back button returns to the schedule', async ({ page }) => {
    await openSession(page, KEYNOTE);

    await goBackToSchedule(page);

    await expect(visibleTitle(page)).toHaveText('Schedule');
    await expect(sessionLink(page, KEYNOTE)).toBeVisible();
    await expect(visible(page.locator('ion-item-sliding'))).toHaveCount(23);
  });

  test('favoriting a session adds it to Favorites', async ({ page }) => {
    await openSession(page, KEYNOTE);
    await button(sessionPage(page, KEYNOTE), 'Add favorite').click();
    await expect(button(sessionPage(page, KEYNOTE), 'Remove favorite')).toBeVisible();
    await goBackToSchedule(page);

    await showFavoritesOnly(page, true);

    await expect(visible(page.locator('ion-item-sliding')).getByRole('heading')).toHaveText([KEYNOTE]);
  });

  test('unfavoriting a session removes it from Favorites', async ({ page }) => {
    await openSession(page, KEYNOTE);
    await button(sessionPage(page, KEYNOTE), 'Add favorite').click();
    await goBackToSchedule(page);
    await showFavoritesOnly(page, true);
    await expect(sessionItem(page, KEYNOTE)).toBeVisible();

    await openSession(page, KEYNOTE);
    await button(sessionPage(page, KEYNOTE), 'Remove favorite').click();
    await expect(button(sessionPage(page, KEYNOTE), 'Add favorite')).toBeVisible();
    await goBackToSchedule(page);

    await expect(visible(page.getByText('No Sessions Found'))).toBeVisible();
    await expect(sessionItem(page, KEYNOTE)).toBeHidden();
  });
});
