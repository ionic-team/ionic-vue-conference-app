import type { Module } from 'vuex';

export interface Session {
  id: number;
  timeStart: string;
  timeEnd: string;
  name: string;
  location: string;
  description: string;
  speakerIds: number[];
  tracks: string[];
  selectedTrackFilters: string[];
  // The schedule day (YYYY-MM-DD) the session is on
  date: string;
  groupTime: string;
  hide?: boolean;
}

/* What the schedule filter passes back when Done is tapped. */
export interface ScheduleFilter {
  trackFilters: string[];
  favoritesOnly: boolean;
}

export interface SessionState {
  searchText: string;
  trackFilters: string[];
  sessions: Session[];
  favoriteSessions: number[];
  tracks: any[];
  selectedTrackFilters: string[];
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
  trackFilters: [],
  sessions: [],
  favoriteSessions: [],
  tracks: [],
  selectedTrackFilters: [],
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
    addTrackFilter(state, trackName: string) {
      if (!state.trackFilters.includes(trackName)) {
        state.trackFilters.push(trackName);
      }
    },
    removeTrackFilter(state, trackName: string) {
      state.trackFilters = state.trackFilters.filter((tn) => tn !== trackName);
    },
    updateTrackFilters(state, trackNames: string[]) {
      state.trackFilters = trackNames;
    },
    updateSelectedTrackFilters(state, trackFilters) {
      state.selectedTrackFilters = trackFilters;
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
    setTracks(state, tracks) {
      state.tracks = tracks;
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
                tracks: session.tracks,
                selectedTrackFilters: [],
                date: day.date,
                groupTime: group.time,
              })),
            ),
          );
          commit('updateSessions', sessions);

          // If this is the first load, initialize all tracks as selected
          if (state.isFirstLoad) {
            const allTracks = [...new Set(sessions.flatMap((s: Session) => s.tracks))];
            commit('updateTrackFilters', allTracks);
            commit('setFirstLoad', false);
          }
        })
        .catch((error) => {
          console.error('Error loading session data:', error);
        });
    },
    fetchTracks({ commit }) {
      return fetch('/data/data.json')
        .then((response) => {
          if (!response.ok) {
            throw Error(`HTTP error! Status: ${response.status}`);
          }
          return response.json();
        })
        .then((data) => {
          commit('setTracks', data.tracks);
        })
        .catch((error) => {
          console.error('Error loading tracks data:', error);
        });
    },
    setSearchText({ commit }, searchText: string) {
      commit('setSearchText', searchText);
    },
    addTrackFilter({ commit }, trackName: string) {
      commit('addTrackFilter', trackName);
    },
    removeTrackFilter({ commit }, trackName: string) {
      commit('removeTrackFilter', trackName);
    },
    updateTrackFilters({ commit }, trackNames: string[]) {
      commit('updateTrackFilters', trackNames);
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
    setSelectedTrackFilters({ commit }, trackFilters) {
      commit('updateSelectedTrackFilters', trackFilters);
    },
  },
  getters: {
    conferenceStart(state) {
      const firstSession = state.sessions.concat().sort((a, b) => Date.parse(a.timeStart) - Date.parse(b.timeStart))[0];
      return firstSession ? firstSession.timeStart : null;
    },
    allTracks(state) {
      return state.sessions
        .reduce((all, session) => all.concat(session.tracks), [] as string[])
        .filter((trackName, index, array) => array.indexOf(trackName) === index)
        .sort();
    },
    allTracksFilter(state) {
      return state.tracks ? state.tracks.slice().sort((a, b) => a.name.localeCompare(b.name)) : [];
    },
    allFiltered(state) {
      return state.sessions.filter((session: Session) => {
        // If no tracks are selected, show no sessions
        if (state.trackFilters.length === 0) return false;

        // Check if session matches track filters
        const matchesTracks = session.tracks.every((track) => state.trackFilters.includes(track));

        // Check if session matches search text
        const matchesSearch = state.searchText
          ? session.name.toLowerCase().includes(state.searchText.toLowerCase())
          : true;

        return matchesTracks && matchesSearch;
      });
    },
    favoritesFiltered(state) {
      return state.sessions.filter((session: Session) => {
        if (!state.favoriteSessions.includes(session.id)) return false;

        // If no tracks are selected, show no sessions
        if (state.trackFilters.length === 0) return false;

        // Check if session matches track filters
        const matchesTracks = session.tracks.every((track) => state.trackFilters.includes(track));

        // Check if session matches search text
        const matchesSearch = state.searchText
          ? session.name.toLowerCase().includes(state.searchText.toLowerCase())
          : true;

        return matchesTracks && matchesSearch;
      });
    },
  },
};

export default sessionStore;
