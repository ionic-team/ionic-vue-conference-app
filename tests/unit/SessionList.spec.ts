import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import type { Store } from 'vuex';

import { stubFetch } from './fixtures';
import { createTestStore } from './store/createTestStore';

import type { StoreState } from '@/store';
import { GENERAL_FILTER } from '@/store/modules/sessions';
import SessionList from '@/views/SessionList.vue';

const { alertCreate, modalCreate, mode } = vi.hoisted(() => ({
  alertCreate: vi.fn(),
  modalCreate: vi.fn(),
  mode: { current: 'md' },
}));

// Render each Ionic component as its own tag so the test can find groups, items and dividers.
vi.mock('@ionic/vue', async () => ({
  getMode: () => mode.current,
  ...(await import('./ionicStubs')).ionTags(
    'IonPage',
    'IonHeader',
    'IonTitle',
    'IonToolbar',
    'IonButtons',
    'IonAvatar',
    'IonChip',
    'IonRippleEffect',
    'IonMenuButton',
    'IonButton',
    'IonIcon',
    'IonSearchbar',
    'IonContent',
    'IonList',
    'IonItemGroup',
    'IonItemDivider',
    'IonLabel',
    'IonItemSliding',
    'IonItem',
    'IonItemOptions',
    'IonItemOption',
    'IonListHeader',
    'IonFab',
    'IonFabButton',
    'IonFabList',
    'IonSegment',
    'IonSegmentButton',
  ),
  alertController: { create: alertCreate },
  modalController: { create: modalCreate },
  loadingController: { create: vi.fn() },
  menuController: { enable: vi.fn() },
}));

type AlertOptions = { header: string; buttons: { text: string; handler: () => void }[] };

let store: Store<StoreState>;

const mountSessionList = async () => {
  const wrapper = mount(SessionList, { global: { plugins: [store] } });
  // Selecting a day scrolls the content to the top, which the stub cannot do.
  Object.assign(wrapper.find('ion-content').element, { scrollToTop: vi.fn() });
  await flushPromises();
  return wrapper;
};

const groups = (wrapper: Awaited<ReturnType<typeof mountSessionList>>) =>
  wrapper
    .findAll('ion-item-group')
    .filter((group) => group.attributes('hidden') === undefined)
    .map((group) => ({
      time: group.find('ion-item-divider').text(),
      sessions: group.findAll('h3').map((h3) => h3.text()),
    }));

// The sliding item's favorite option for a session.
const favoriteOption = (wrapper: Awaited<ReturnType<typeof mountSessionList>>, name: string) =>
  wrapper
    .findAll('ion-item-sliding')
    .find((item) => item.find('h3').text() === name)!
    .find('ion-item-option');

enableAutoUnmount(afterEach);

beforeEach(() => {
  vi.clearAllMocks();
  stubFetch();
  store = createTestStore();
  alertCreate.mockResolvedValue({ present: vi.fn() });
  mode.current = 'md';
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('SessionList', () => {
  it('loads the sessions and groups them by time, earliest first within a group', async () => {
    const wrapper = await mountSessionList();

    expect(groups(wrapper)).toEqual([
      { time: '8:00 am', sessions: ['Breakfast'] },
      { time: '9:15 am', sessions: ['University of Ionic', 'Getting Started with Ionic', 'Ionic Tooling'] },
      { time: '10:00 am', sessions: ['Migrating to Vue'] },
    ]);
    expect(wrapper.find('ion-item').attributes('router-link')).toBe('/tabs/schedule/session/1');
  });

  it('shows the categories and speakers of each session', async () => {
    const wrapper = await mountSessionList();
    const migrating = wrapper
      .findAll('ion-item-sliding')
      .find((item) => item.find('h3').text() === 'Migrating to Vue')!;

    expect(migrating.findAll('.category-chip').map((chip) => chip.text())).toEqual(['Ionic', 'Vue']);
    expect(migrating.findAll('.category-chip').map((chip) => chip.attributes('style'))).toEqual([
      '--category-color: var(--ion-color-ionic);',
      '--category-color: var(--ion-color-vue);',
    ]);
    expect(migrating.findAll('.speaker-avatars ion-avatar')).toHaveLength(2);
    expect(migrating.find('.session-speakers').text()).toBe('Rachel Rabbit, Ted Turtle');
  });

  it('colors each card with its first category', async () => {
    const wrapper = await mountSessionList();
    const card = (name: string) => wrapper.findAll('ion-item-sliding').find((item) => item.find('h3').text() === name)!;

    expect(card('Migrating to Vue').attributes('style')).toBe(
      '--category-color: var(--ion-color-ionic); --category-surface: var(--ion-color-ionic-surface);',
    );
    expect(card('Ionic Tooling').attributes('style')).toBe(
      '--category-color: var(--ion-color-tooling); --category-surface: var(--ion-color-tooling-surface);',
    );
    expect(card('Ionic Tooling').classes()).toEqual(['session-card']);
  });

  it('shows general events as General cards with an event badge and no category chip', async () => {
    const wrapper = await mountSessionList();
    await wrapper.find('ion-segment').trigger('ion-change', { detail: { value: '2047-05-16' } });
    await flushPromises();
    const lunch = wrapper.findAll('ion-item-sliding').find((item) => item.find('h3').text() === 'Lunch')!;
    const keynote = wrapper
      .findAll('ion-item-sliding')
      .find((item) => item.find('h3').text() === "Keynote: What's Next for Cross-Platform Development")!;

    expect(lunch.classes()).toContain('session-card-general');
    // The General card colors come from the session-card-general class, not inline category colors.
    expect(lunch.attributes('style')).toBeUndefined();
    expect(lunch.find('.event-badge').text()).toBe('Food & Drink');
    expect(lunch.find('.category-chip').exists()).toBe(false);
    expect(keynote.classes()).not.toContain('session-card-general');
    expect(keynote.find('.event-badge').exists()).toBe(false);
  });

  it('shows a day row with a button for each day and selects the first day', async () => {
    const wrapper = await mountSessionList();
    const segment = wrapper.find('ion-segment');

    expect(segment.attributes('value')).toBe('2047-05-15');
    expect(
      segment.findAll('ion-segment-button').map((button) => ({
        value: button.attributes('value'),
        weekday: button.find('.day-weekday').text(),
        day: button.find('.day-number').text(),
        ariaLabel: button.attributes('aria-label'),
      })),
    ).toEqual([
      { value: '2047-05-15', weekday: 'Wed', day: '15', ariaLabel: 'Wednesday, May 15' },
      { value: '2047-05-16', weekday: 'Thu', day: '16', ariaLabel: 'Thursday, May 16' },
    ]);
  });

  it('shows the sessions of the selected day and scrolls to the top', async () => {
    const wrapper = await mountSessionList();
    const scrollToTop = vi.fn();
    Object.assign(wrapper.find('ion-content').element, { scrollToTop });

    await wrapper.find('ion-segment').trigger('ion-change', { detail: { value: '2047-05-16' } });
    await flushPromises();

    expect(groups(wrapper)).toEqual([
      { time: '9:00 am', sessions: ["Keynote: What's Next for Cross-Platform Development"] },
      { time: '12:00 pm', sessions: ['Lunch'] },
    ]);
    expect(wrapper.find('ion-segment').attributes('value')).toBe('2047-05-16');
    expect(scrollToTop).toHaveBeenCalled();

    await wrapper.find('ion-segment').trigger('ion-change', { detail: { value: '2047-05-15' } });
    await flushPromises();

    expect(groups(wrapper)).toHaveLength(3);
  });

  it('shows one day row, under the title toolbar', async () => {
    const wrapper = await mountSessionList();

    expect(wrapper.findAll('ion-segment')).toHaveLength(1);
    const toolbars = wrapper.find('ion-header').findAll(':scope > ion-toolbar');
    expect(toolbars).toHaveLength(2);
    expect(toolbars[0].find('ion-title').text()).toBe('Schedule');
    expect(toolbars[1].find('ion-segment').exists()).toBe(true);
  });

  it('shows the times and location of each session', async () => {
    const wrapper = await mountSessionList();

    expect(wrapper.find('ion-item-sliding p').text()).toBe('8:00 am – 9:00 am · Dining Hall');
  });

  it('shows times in the device time zone when the conference time zone is turned off', async () => {
    const resolvedOptions = vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
      timeZone: 'America/New_York',
    } as Intl.ResolvedDateTimeFormatOptions);
    onTestFinished(() => resolvedOptions.mockRestore());
    const wrapper = await mountSessionList();

    await store.dispatch('setConferenceTimeZone', false);
    await flushPromises();

    expect(groups(wrapper).map((group) => group.time)).toEqual(['9:00 am', '10:15 am', '11:00 am']);
    const gettingStarted = wrapper
      .findAll('ion-item-sliding')
      .find((item) => item.find('h3').text() === 'Getting Started with Ionic')!;
    expect(gettingStarted.find('p').text()).toBe('10:30 am – 10:45 am · Hall 2');
  });

  it('shows times on a 24-hour clock when that time format is picked', async () => {
    const wrapper = await mountSessionList();

    await store.dispatch('setTimeFormat', '24h');
    await flushPromises();

    expect(groups(wrapper).map((group) => group.time)).toEqual(['08:00', '09:15', '10:00']);
    expect(wrapper.find('ion-item-sliding p').text()).toBe('08:00 – 09:00 · Dining Hall');
  });

  it('updates the list when the search changes', async () => {
    const wrapper = await mountSessionList();

    await wrapper.find('ion-searchbar').trigger('ion-input', { detail: { value: 'tooling' } });
    await flushPromises();

    expect(store.state.sessions.searchText).toBe('tooling');
    expect(groups(wrapper)).toEqual([{ time: '9:15 am', sessions: ['Ionic Tooling'] }]);
  });

  it('shows the empty state when nothing matches', async () => {
    const wrapper = await mountSessionList();

    await store.dispatch('setSearchText', 'nothing matches this');
    await flushPromises();

    expect(groups(wrapper)).toEqual([]);
    expect(wrapper.find('ion-list-header').isVisible()).toBe(true);
  });

  // Opens the filter and closes it with Done, passing back the given Favorites only setting.
  const applyFilter = async (wrapper: Awaited<ReturnType<typeof mountSessionList>>, favoritesOnly: boolean) => {
    modalCreate.mockResolvedValue({
      present: vi.fn(),
      onDidDismiss: () =>
        Promise.resolve({ data: { categoryFilters: store.state.sessions.categoryFilters, favoritesOnly } }),
    });
    await wrapper
      .findAll('ion-button')
      .find((button) => button.attributes('aria-label') === 'Filter')!
      .trigger('click');
    await flushPromises();
  };

  it('marks the favorite sessions with a star', async () => {
    const wrapper = await mountSessionList();

    await store.dispatch('addFavorite', 3);
    await flushPromises();

    const starred = wrapper
      .findAll('ion-item-sliding')
      .filter((item) => item.find('ion-icon[aria-label="Favorite"]').exists())
      .map((item) => item.find('h3').text());
    expect(starred).toEqual(['Ionic Tooling']);
  });

  const chips = (wrapper: Awaited<ReturnType<typeof mountSessionList>>) => wrapper.findAll('.filter-chip');
  const chipText = (wrapper: Awaited<ReturnType<typeof mountSessionList>>) => chips(wrapper).map((chip) => chip.text());

  // Shows only the given categories, along with the general events unless General is left out.
  const showCategories = async (names: string[], general = true) => {
    await store.dispatch('fetchCategories');
    await store.dispatch('updateCategoryFilters', general ? [GENERAL_FILTER, ...names] : names);
    await flushPromises();
  };

  // Selects a schedule day.
  const selectDay = async (wrapper: Awaited<ReturnType<typeof mountSessionList>>, date: string) => {
    await wrapper.find('ion-segment').trigger('ion-change', { detail: { value: date } });
    await flushPromises();
  };

  it('shows unselected Favorites and Categories chips when nothing is filtered', async () => {
    const wrapper = await mountSessionList();

    expect(chipText(wrapper)).toEqual(['Favorites', 'Categories']);
    expect(chips(wrapper).map((chip) => chip.classes('filter-chip-selected'))).toEqual([false, false]);
    expect(chips(wrapper)[0].attributes('aria-pressed')).toBe('false');
    expect(wrapper.find('.filtered-by').exists()).toBe(false);
  });

  it('selects the chips and counts the shown categories when filtered', async () => {
    const wrapper = await mountSessionList();
    await showCategories(['Ionic', 'Community']);
    await applyFilter(wrapper, true);

    expect(chipText(wrapper)).toEqual(['Favorites', `2 of ${store.getters.allCategoriesFilter.length} Categories`]);
    expect(chips(wrapper).map((chip) => chip.classes('filter-chip-selected'))).toEqual([true, true]);
    expect(chips(wrapper)[0].attributes('aria-pressed')).toBe('true');
  });

  it('names the category when only one category is shown', async () => {
    const wrapper = await mountSessionList();
    await showCategories(['Community']);

    expect(chipText(wrapper)[1]).toBe('Community');
  });

  it('notes No General when every category is shown but General is not', async () => {
    const wrapper = await mountSessionList();
    await showCategories(['Community', 'Ionic', 'Tooling', 'Vue'], false);

    expect(chipText(wrapper)[1]).toBe('No General');
    expect(chips(wrapper)[1].classes('filter-chip-selected')).toBe(true);
  });

  it('adds No General to the category summary when General is not shown', async () => {
    const wrapper = await mountSessionList();

    await showCategories(['Community'], false);
    expect(chipText(wrapper)[1]).toBe('Community, No General');

    await showCategories(['Ionic', 'Community'], false);
    expect(chipText(wrapper)[1]).toBe(`2 of ${store.getters.allCategoriesFilter.length} Categories, No General`);
  });

  it('includes General with every category on the first load', async () => {
    await mountSessionList();

    expect(store.state.sessions.categoryFilters[0]).toBe(GENERAL_FILTER);
  });

  it('hides and shows the general events with the General filter', async () => {
    const wrapper = await mountSessionList();
    await selectDay(wrapper, '2047-05-16');

    await showCategories(['Community', 'Ionic', 'Tooling', 'Vue'], false);
    expect(groups(wrapper)).toEqual([
      { time: '9:00 am', sessions: ["Keynote: What's Next for Cross-Platform Development"] },
    ]);

    await showCategories(['Community', 'Ionic', 'Tooling', 'Vue']);
    expect(groups(wrapper)).toEqual([
      { time: '9:00 am', sessions: ["Keynote: What's Next for Cross-Platform Development"] },
      { time: '12:00 pm', sessions: ['Lunch'] },
    ]);
  });

  it('shows the empty state when every category is deselected', async () => {
    const wrapper = await mountSessionList();
    await selectDay(wrapper, '2047-05-16');

    await showCategories([], false);

    expect(groups(wrapper)).toEqual([]);
    expect(wrapper.find('ion-list-header').isVisible()).toBe(true);
  });

  it('turns Favorites only on and off from the Favorites chip', async () => {
    const wrapper = await mountSessionList();
    await store.dispatch('addFavorite', 3);
    await flushPromises();

    await chips(wrapper)[0].trigger('click');
    await flushPromises();
    expect(chips(wrapper)[0].attributes('aria-pressed')).toBe('true');
    expect(groups(wrapper)).toEqual([{ time: '9:15 am', sessions: ['Ionic Tooling'] }]);

    await chips(wrapper)[0].trigger('click');
    await flushPromises();
    expect(chips(wrapper)[0].attributes('aria-pressed')).toBe('false');
    expect(groups(wrapper)).toHaveLength(3);
  });

  it('opens the filter from the Categories chip', async () => {
    const wrapper = await mountSessionList();
    modalCreate.mockResolvedValue({ present: vi.fn(), onDidDismiss: () => Promise.resolve({}) });

    expect(chips(wrapper)[1].attributes('aria-haspopup')).toBe('dialog');
    await chips(wrapper)[1].trigger('click');
    await flushPromises();

    expect(modalCreate).toHaveBeenCalled();
  });

  describe('on iOS', () => {
    beforeEach(() => {
      mode.current = 'ios';
    });

    it('shows the day row only in the collapsing header, after the searchbar', async () => {
      const wrapper = await mountSessionList();

      expect(wrapper.findAll('ion-segment')).toHaveLength(1);
      const [header, condenseHeader] = wrapper.findAll('ion-header');
      expect(header.find('ion-segment').exists()).toBe(false);
      expect(condenseHeader.attributes('collapse')).toBe('condense');
      const toolbars = condenseHeader.findAll('ion-toolbar');
      expect(toolbars).toHaveLength(3);
      expect(toolbars[2].find('ion-segment').exists()).toBe(true);
    });

    it('shows no Filtered by line or chips when nothing is filtered', async () => {
      const wrapper = await mountSessionList();

      expect(wrapper.find('.filtered-by').exists()).toBe(false);
      expect(chips(wrapper)).toEqual([]);
    });

    it('lists the active filters in the Filtered by line', async () => {
      const wrapper = await mountSessionList();
      await showCategories(['Ionic', 'Community']);
      await applyFilter(wrapper, true);

      expect(wrapper.find('.filtered-by').text()).toBe(
        `Filtered by: Favorites, 2 of ${store.getters.allCategoriesFilter.length} Categories`,
      );
    });

    it('lists only the category filter when favorites are not filtered', async () => {
      const wrapper = await mountSessionList();
      await showCategories(['Community']);

      expect(wrapper.find('.filtered-by').text()).toBe('Filtered by: Community');
    });

    it('notes No General in the Filtered by line when General is not shown', async () => {
      const wrapper = await mountSessionList();
      await showCategories(['Community', 'Ionic', 'Tooling', 'Vue'], false);

      expect(wrapper.find('.filtered-by').text()).toBe('Filtered by: No General');
    });

    it('opens the filter from the Filtered by line', async () => {
      const wrapper = await mountSessionList();
      await showCategories(['Community']);
      modalCreate.mockResolvedValue({ present: vi.fn(), onDidDismiss: () => Promise.resolve({}) });

      expect(wrapper.find('.filtered-by').attributes('aria-haspopup')).toBe('dialog');
      await wrapper.find('.filtered-by').trigger('click');
      await flushPromises();

      expect(modalCreate).toHaveBeenCalled();
    });
  });

  it('opens the filter with the Favorites only setting', async () => {
    const wrapper = await mountSessionList();

    await applyFilter(wrapper, true);
    await applyFilter(wrapper, true);

    expect(modalCreate).toHaveBeenLastCalledWith(
      expect.objectContaining({ componentProps: expect.objectContaining({ favoritesOnly: true }) }),
    );
  });

  it('shows only favorites when the filter turns on Favorites only', async () => {
    const wrapper = await mountSessionList();
    await store.dispatch('addFavorite', 3);

    await applyFilter(wrapper, true);

    expect(groups(wrapper)).toEqual([{ time: '9:15 am', sessions: ['Ionic Tooling'] }]);
    expect(favoriteOption(wrapper, 'Ionic Tooling').text()).toBe('Remove');

    await applyFilter(wrapper, false);

    expect(groups(wrapper)).toHaveLength(3);
  });

  it('keeps showing only favorites when the search changes', async () => {
    const wrapper = await mountSessionList();
    await store.dispatch('addFavorite', 3);
    await applyFilter(wrapper, true);

    await store.dispatch('setSearchText', 'ionic');
    await flushPromises();

    expect(groups(wrapper)).toEqual([{ time: '9:15 am', sessions: ['Ionic Tooling'] }]);
  });

  it('favorites a session from its sliding item', async () => {
    const wrapper = await mountSessionList();

    await favoriteOption(wrapper, 'Ionic Tooling').trigger('click');
    await flushPromises();

    expect(store.state.sessions.favoriteSessions).toEqual([3]);
    expect(alertCreate).toHaveBeenCalledWith(expect.objectContaining({ header: 'Favorite Added' }));
  });

  it('offers to remove a session that is already a favorite', async () => {
    const wrapper = await mountSessionList();
    await store.dispatch('addFavorite', 3);

    await favoriteOption(wrapper, 'Ionic Tooling').trigger('click');
    await flushPromises();

    const alert = alertCreate.mock.calls[0][0] as AlertOptions;
    expect(alert.header).toBe('Favorite already added');

    // The handler closes the sliding item, which the stub doesn't have.
    vi.spyOn(HTMLElement.prototype, 'closest').mockReturnValue({ close: vi.fn() } as any);
    alert.buttons.find((button) => button.text === 'Remove')!.handler();

    expect(store.state.sessions.favoriteSessions).toEqual([]);
  });
});
