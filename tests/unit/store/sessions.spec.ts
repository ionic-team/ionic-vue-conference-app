import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Store } from 'vuex';

import { conferenceData, stubFetch } from '../fixtures';

import { createTestStore } from './createTestStore';

import type { StoreState } from '@/store';
import type { Session } from '@/store/modules/sessions';
import { GENERAL_FILTER } from '@/store/modules/sessions';

const session = (overrides: Partial<Session>): Session => ({
  id: 1,
  timeStart: '2047-05-15T08:00:00-05:00',
  timeEnd: '2047-05-15T09:00:00-05:00',
  name: 'Session',
  location: 'Hall 1',
  description: '',
  speakerIds: [],
  categories: ['Ionic'],
  selectedCategoryFilters: [],
  date: '2047-05-15',
  groupTime: '2047-05-15T08:00:00-05:00',
  ...overrides,
});

const sessions: Session[] = [
  session({ id: 1, name: 'Breakfast', categories: ['Community'] }),
  session({ id: 2, name: 'Getting Started with Ionic', categories: ['Ionic'] }),
  session({ id: 3, name: 'Ionic Tooling', categories: ['Tooling'] }),
  session({ id: 4, name: 'Migrating to Vue', categories: ['Ionic', 'Vue'] }),
];

const names = (list: Session[]) => list.map((s) => s.name);

let store: Store<StoreState>;

beforeEach(() => {
  store = createTestStore();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('sessions getters', () => {
  beforeEach(() => {
    store.commit('updateSessions', sessions);
    store.commit('updateCategoryFilters', ['Community', 'Ionic', 'Tooling', 'Vue']);
  });

  it('lists every session when all categories are included and there is no search', () => {
    expect(names(store.getters.allFiltered)).toEqual(names(sessions));
  });

  it('filters sessions by name, ignoring case', () => {
    store.commit('setSearchText', 'IONIC');

    expect(names(store.getters.allFiltered)).toEqual(['Getting Started with Ionic', 'Ionic Tooling']);
  });

  it('matches the search anywhere in the name', () => {
    store.commit('setSearchText', 'ting');

    expect(names(store.getters.allFiltered)).toEqual(['Getting Started with Ionic', 'Migrating to Vue']);
  });

  it('shows every session again when the search is cleared', () => {
    store.commit('setSearchText', 'tooling');
    store.commit('setSearchText', '');

    expect(store.getters.allFiltered).toHaveLength(sessions.length);
  });

  it('hides the sessions of an excluded category', () => {
    store.commit('removeCategoryFilter', 'Community');

    expect(names(store.getters.allFiltered)).not.toContain('Breakfast');
    expect(store.getters.allFiltered).toHaveLength(3);
  });

  it('hides a session when any one of its categories is excluded', () => {
    store.commit('removeCategoryFilter', 'Vue');

    expect(names(store.getters.allFiltered)).not.toContain('Migrating to Vue');
  });

  it('shows the sessions of a category again when it is included', () => {
    store.commit('removeCategoryFilter', 'Community');
    store.commit('addCategoryFilter', 'Community');

    expect(names(store.getters.allFiltered)).toContain('Breakfast');
  });

  it('shows no sessions, general events included, when every category is excluded', () => {
    store.commit('updateSessions', [...sessions, session({ id: 5, name: 'Registration', categories: [] })]);
    store.commit('updateFavoriteFilter', [1, 5]);
    store.commit('updateCategoryFilters', []);

    expect(store.getters.allFiltered).toEqual([]);
    expect(store.getters.favoritesFiltered).toEqual([]);
  });

  it('shows general events with no category only while General is included', () => {
    store.commit('updateSessions', [...sessions, session({ id: 5, name: 'Registration', categories: [] })]);

    expect(names(store.getters.allFiltered)).not.toContain('Registration');

    store.commit('addCategoryFilter', GENERAL_FILTER);
    expect(names(store.getters.allFiltered)).toContain('Registration');

    store.commit('updateCategoryFilters', [GENERAL_FILTER]);
    expect(names(store.getters.allFiltered)).toEqual(['Registration']);
  });

  it('applies the General filter to favorite general events too', () => {
    store.commit('updateSessions', [...sessions, session({ id: 5, name: 'Registration', categories: [] })]);
    store.commit('updateFavoriteFilter', [1, 5]);

    expect(names(store.getters.favoritesFiltered)).toEqual(['Breakfast']);

    store.commit('addCategoryFilter', GENERAL_FILTER);
    expect(names(store.getters.favoritesFiltered)).toEqual(['Breakfast', 'Registration']);
  });

  it('combines the search with the category filters', () => {
    store.commit('setSearchText', 'ionic');
    store.commit('removeCategoryFilter', 'Tooling');

    expect(names(store.getters.allFiltered)).toEqual(['Getting Started with Ionic']);
  });

  it('lists only favorite sessions under favorites', () => {
    expect(store.getters.favoritesFiltered).toEqual([]);

    store.commit('addFavorite', 3);
    store.commit('addFavorite', 1);

    expect(names(store.getters.favoritesFiltered)).toEqual(['Breakfast', 'Ionic Tooling']);
  });

  it('applies the search and category filters to favorites too', () => {
    store.commit('updateFavoriteFilter', [1, 2, 3]);
    store.commit('setSearchText', 'ionic');
    store.commit('removeCategoryFilter', 'Tooling');

    expect(names(store.getters.favoritesFiltered)).toEqual(['Getting Started with Ionic']);
  });

  it('lists the categories used by the sessions once, sorted', () => {
    expect(store.getters.allCategories).toEqual(['Community', 'Ionic', 'Tooling', 'Vue']);
  });

  it('sorts the categories shown in the filter by name', () => {
    store.commit('setCategories', conferenceData.categories);

    expect(store.getters.allCategoriesFilter.map((t: { name: string }) => t.name)).toEqual([
      'Community',
      'Ionic',
      'Tooling',
      'Vue',
    ]);
  });

  it('finds the start time of the earliest session', () => {
    store.commit('updateSessions', [
      session({ id: 1, timeStart: '2047-05-16T08:00:00-05:00' }),
      session({ id: 2, timeStart: '2047-05-15T08:15:00-05:00' }),
      session({ id: 3, timeStart: '2047-05-15T09:00:00-05:00' }),
    ]);

    expect(store.getters.conferenceStart).toBe('2047-05-15T08:15:00-05:00');
  });

  it('has no conference start without sessions', () => {
    store.commit('updateSessions', []);

    expect(store.getters.conferenceStart).toBeNull();
  });
});

describe('sessions mutations', () => {
  it('adds a favorite only once and removes it', () => {
    store.commit('addFavorite', 2);
    store.commit('addFavorite', 2);
    expect(store.state.sessions.favoriteSessions).toEqual([2]);

    store.commit('removeFavorite', 2);
    expect(store.state.sessions.favoriteSessions).toEqual([]);
  });

  it('clears every favorite', async () => {
    store.commit('addFavorite', 2);
    store.commit('addFavorite', 5);

    await store.dispatch('clearFavorites');

    expect(store.state.sessions.favoriteSessions).toEqual([]);
  });

  it('adds a category filter only once and removes it', () => {
    store.commit('addCategoryFilter', 'Ionic');
    store.commit('addCategoryFilter', 'Ionic');
    store.commit('addCategoryFilter', 'Vue');
    expect(store.state.sessions.categoryFilters).toEqual(['Ionic', 'Vue']);

    store.commit('removeCategoryFilter', 'Ionic');
    expect(store.state.sessions.categoryFilters).toEqual(['Vue']);
  });
});

describe('sessions actions', () => {
  it('loads the sessions from the conference data', async () => {
    const fetch = stubFetch();

    await store.dispatch('loadSessionData');

    expect(fetch).toHaveBeenCalledWith('/data/data.json');
    expect(store.state.sessions.schedule).toEqual(conferenceData.schedule);
    expect(store.state.sessions.timeZone).toBe('America/Chicago');
    expect(store.state.sessions.sessions).toHaveLength(7);
    expect(store.state.sessions.sessions[1]).toEqual({
      id: 2,
      timeStart: '2047-05-15T09:30:00-05:00',
      timeEnd: '2047-05-15T09:45:00-05:00',
      name: 'Getting Started with Ionic',
      location: 'Hall 2',
      description: 'Mobile devices and browsers are now advanced enough...',
      speakerIds: [1],
      categories: ['Ionic'],
      selectedCategoryFilters: [],
      date: '2047-05-15',
      groupTime: '2047-05-15T09:15:00-05:00',
    });
  });

  it('loads the sessions of every day, each with its day', async () => {
    stubFetch();

    await store.dispatch('loadSessionData');

    const keynote = store.state.sessions.sessions.find(
      (s) => s.name === "Keynote: What's Next for Cross-Platform Development",
    )!;
    expect(keynote.id).toBe(6);
    expect(keynote.date).toBe('2047-05-16');
    expect(keynote.speakerIds).toEqual([2]);
  });

  it('links sessions to their speakers by name and defaults missing fields', async () => {
    stubFetch();

    await store.dispatch('loadSessionData');

    const byId = (id: number) => store.state.sessions.sessions.find((s) => s.id === id)!;
    expect(byId(5).speakerIds).toEqual([3, 1]);
    expect(byId(1).speakerIds).toEqual([]);
    expect(byId(1).description).toBe('');
  });

  it('includes every category on the first load only', async () => {
    stubFetch();

    await store.dispatch('loadSessionData');

    expect(store.state.sessions.categoryFilters).toEqual([GENERAL_FILTER, 'Community', 'Ionic', 'Tooling', 'Vue']);
    expect(store.state.sessions.isFirstLoad).toBe(false);

    store.commit('removeCategoryFilter', 'Community');
    await store.dispatch('loadSessionData');

    expect(store.state.sessions.categoryFilters).toEqual([GENERAL_FILTER, 'Ionic', 'Tooling', 'Vue']);
  });

  it('keeps the current sessions when loading fails', async () => {
    store.commit('updateSessions', sessions);
    stubFetch({}, false);

    await store.dispatch('loadSessionData');

    expect(store.state.sessions.sessions).toEqual(sessions);
    expect(console.error).toHaveBeenCalledWith('Error loading session data:', expect.any(Error));
  });

  it('loads the categories for the filter', async () => {
    stubFetch();

    await store.dispatch('fetchCategories');

    expect(store.state.sessions.categories).toEqual(conferenceData.categories);
  });

  it('keeps the categories when loading them fails', async () => {
    stubFetch({}, false);

    await store.dispatch('fetchCategories');

    expect(store.state.sessions.categories).toEqual([]);
    expect(console.error).toHaveBeenCalledWith('Error loading categories data:', expect.any(Error));
  });

  it('updates the search, category filters and favorites', async () => {
    await store.dispatch('setSearchText', 'vue');
    await store.dispatch('updateCategoryFilters', ['Vue']);
    await store.dispatch('addCategoryFilter', 'Ionic');
    await store.dispatch('removeCategoryFilter', 'Vue');
    await store.dispatch('addFavorite', 4);
    await store.dispatch('addFavorite', 5);
    await store.dispatch('removeFavorite', 4);

    expect(store.state.sessions.searchText).toBe('vue');
    expect(store.state.sessions.categoryFilters).toEqual(['Ionic']);
    expect(store.state.sessions.favoriteSessions).toEqual([5]);

    await store.dispatch('updateFavoriteFilter', [1, 2]);
    expect(store.state.sessions.favoriteSessions).toEqual([1, 2]);
  });
});
