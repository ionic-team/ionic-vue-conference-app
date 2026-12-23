import type { Module } from 'vuex';

// The filter name for general events like meals, which have no category
export const GENERAL_FILTER = 'General';

export interface Session {
  id: number;
  timeStart: string;
  timeEnd: string;
  name: string;
  location: string;
  description: string;
  speakerIds: number[];
  categories: string[];
  // The event type of a general event with no category, such as "Food & Drink", shown as its badge
  eventType?: string;
  selectedCategoryFilters: string[];
  // The schedule day (YYYY-MM-DD) the session is on
  date: string;
  groupTime: string;
  hide?: boolean;
}

/* What the schedule filter passes back when Done is tapped. */
export interface ScheduleFilter {
  categoryFilters: string[];
  favoritesOnly: boolean;
}

export interface SessionState {
  searchText: string;
  categoryFilters: string[];
  sessions: Session[];
  favoriteSessions: number[];
  categories: any[];
  selectedCategoryFilters: string[];
  isFirstLoad: boolean;
  schedule: any[];
  // IANA time zone of the venue, for example "America/Chicago"
  timeZone: string;
}

export interface SessionGroup {
  startTime: string;
  sessions: Session[];
  isFirstLoad: true;
}

// A function, so every store gets its own copy instead of sharing one object.
const defaultState = (): SessionState => ({
  searchText: '',
  categoryFilters: [],
  sessions: [],
  favoriteSessions: [],
  categories: [],
  selectedCategoryFilters: [],
  isFirstLoad: true,
  schedule: [],
  timeZone: '',
});

const sessionStore: Module<SessionState, {}> = {
  state: defaultState,
  mutations: {
    updateSessions(state, sessions: Session[]) {
      state.sessions = sessions;
    },
    updateSchedule(state, schedule: any[]) {
      state.schedule = schedule;
    },
    setTimeZone(state, timeZone: string) {
      state.timeZone = timeZone;
    },
    setSearchText(state, searchText: string) {
      state.searchText = searchText;
    },
    addCategoryFilter(state, categoryName: string) {
      if (!state.categoryFilters.includes(categoryName)) {
        state.categoryFilters.push(categoryName);
      }
    },
    removeCategoryFilter(state, categoryName: string) {
      state.categoryFilters = state.categoryFilters.filter((name) => name !== categoryName);
    },
    updateCategoryFilters(state, categoryNames: string[]) {
      state.categoryFilters = categoryNames;
    },
    updateSelectedCategoryFilters(state, categoryFilters) {
      state.selectedCategoryFilters = categoryFilters;
    },
    addFavorite(state, sessionId: number) {
      if (!state.favoriteSessions.includes(sessionId)) {
        state.favoriteSessions.push(sessionId);
      }
    },
    removeFavorite(state, sessionId: number) {
      state.favoriteSessions = state.favoriteSessions.filter((fsId) => fsId !== sessionId);
    },
    updateFavoriteFilter(state, sessionIds: number[]) {
      state.favoriteSessions = sessionIds;
    },
    clearFavorites(state) {
      state.favoriteSessions = [];
    },
    setCategories(state, categories) {
      state.categories = categories;
    },
    setFirstLoad(state, value: boolean) {
      state.isFirstLoad = value;
    },
  },
  actions: {
    loadSessionData({ commit, state }) {
      return fetch('/data/data.json')
        .then((response) => {
          if (!response.ok) {
            throw Error(`HTTP error! Status: ${response.status}`);
          }
          return response.json();
        })
        .then((data) => {
          commit('setTimeZone', data.timeZone);
          commit('updateSchedule', data.schedule);

          // Create a map of speaker names to IDs
          const speakerNameToId = new Map(data.speakers.map((s: any) => [s.name, parseInt(s.id)]));

          // The sessions of every day, each with the day it is on
          const sessions = data.schedule.flatMap((day: any) =>
            day.groups.flatMap((group: any) =>
              group.sessions.map((session: any) => ({
                id: parseInt(session.id),
                timeStart: session.timeStart,
                timeEnd: session.timeEnd,
                name: session.name,
                location: session.location,
                description: session.description || '',
                speakerIds: (session.speakerNames || []).map((name: string) => speakerNameToId.get(name)),
                categories: session.categories,
                eventType: session.eventType,
                selectedCategoryFilters: [],
                date: day.date,
                groupTime: group.time,
              })),
            ),
          );
          commit('updateSessions', sessions);

          // If this is the first load, initialize all categories as selected
          if (state.isFirstLoad) {
            const allCategories = [...new Set(sessions.flatMap((s: Session) => s.categories))];
            commit('updateCategoryFilters', [GENERAL_FILTER, ...allCategories]);
            commit('setFirstLoad', false);
          }
        })
        .catch((error) => {
          console.error('Error loading session data:', error);
        });
    },
    fetchCategories({ commit }) {
      return fetch('/data/data.json')
        .then((response) => {
          if (!response.ok) {
            throw Error(`HTTP error! Status: ${response.status}`);
          }
          return response.json();
        })
        .then((data) => {
          commit('setCategories', data.categories);
        })
        .catch((error) => {
          console.error('Error loading categories data:', error);
        });
    },
    setSearchText({ commit }, searchText: string) {
      commit('setSearchText', searchText);
    },
    addCategoryFilter({ commit }, categoryName: string) {
      commit('addCategoryFilter', categoryName);
    },
    removeCategoryFilter({ commit }, categoryName: string) {
      commit('removeCategoryFilter', categoryName);
    },
    updateCategoryFilters({ commit }, categoryNames: string[]) {
      commit('updateCategoryFilters', categoryNames);
    },
    addFavorite({ commit }, sessionId: number) {
      commit('addFavorite', sessionId);
    },
    removeFavorite({ commit }, sessionId: number) {
      commit('removeFavorite', sessionId);
    },
    updateFavoriteFilter({ commit }, sessionIds: number[]) {
      commit('updateFavoriteFilter', sessionIds);
    },
    clearFavorites({ commit }) {
      commit('clearFavorites');
    },
    setSelectedCategoryFilters({ commit }, categoryFilters) {
      commit('updateSelectedCategoryFilters', categoryFilters);
    },
  },
  getters: {
    conferenceStart(state) {
      const firstSession = state.sessions.concat().sort((a, b) => Date.parse(a.timeStart) - Date.parse(b.timeStart))[0];
      return firstSession ? firstSession.timeStart : null;
    },
    allCategories(state) {
      return state.sessions
        .reduce((all, session) => all.concat(session.categories), [] as string[])
        .filter((categoryName, index, array) => array.indexOf(categoryName) === index)
        .sort();
    },
    allCategoriesFilter(state) {
      return state.categories ? state.categories.slice().sort((a, b) => a.name.localeCompare(b.name)) : [];
    },
    allFiltered(state) {
      return state.sessions.filter((session: Session) => {
        // Check if session matches category filters. General events like meals have no category, so they match while General is selected.
        const matchesCategories = session.categories.length
          ? session.categories.every((category) => state.categoryFilters.includes(category))
          : state.categoryFilters.includes(GENERAL_FILTER);

        // Check if session matches search text
        const matchesSearch = state.searchText
          ? session.name.toLowerCase().includes(state.searchText.toLowerCase())
          : true;

        return matchesCategories && matchesSearch;
      });
    },
    favoritesFiltered(state) {
      return state.sessions.filter((session: Session) => {
        if (!state.favoriteSessions.includes(session.id)) return false;

        // Check if session matches category filters. General events like meals have no category, so they match while General is selected.
        const matchesCategories = session.categories.length
          ? session.categories.every((category) => state.categoryFilters.includes(category))
          : state.categoryFilters.includes(GENERAL_FILTER);

        // Check if session matches search text
        const matchesSearch = state.searchText
          ? session.name.toLowerCase().includes(state.searchText.toLowerCase())
          : true;

        return matchesCategories && matchesSearch;
      });
    },
  },
};

export default sessionStore;
