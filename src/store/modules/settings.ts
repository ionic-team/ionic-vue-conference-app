import { Preferences } from '@capacitor/preferences';
import type { Module } from 'vuex';

import type { StoreState } from '@/store';

export type Appearance = 'system' | 'light' | 'dark';
export type TimeFormat = 'system' | '12h' | '24h';

export interface SettingsState {
  appearance: Appearance;
  // Whether the schedule shows times in the conference time zone instead of the device time zone.
  conferenceTimeZone: boolean;
  timeFormat: TimeFormat;
  // Set once the user changes a setting, so the saved one does not replace it.
  hasPickedAppearance: boolean;
  hasPickedConferenceTimeZone: boolean;
  hasPickedTimeFormat: boolean;
}

const APPEARANCE = 'appearance';
const CONFERENCE_TIME_ZONE = 'conference_time_zone';
const TIME_FORMAT = 'time_format';
const APPEARANCES: Appearance[] = ['system', 'light', 'dark'];
const TIME_FORMATS: TimeFormat[] = ['system', '12h', '24h'];

const toTimeFormat = (value: unknown): TimeFormat | undefined => TIME_FORMATS.find((choice) => choice === value);

// Whether the device shows times on a 24-hour clock.
const deviceUses24Hour = (): boolean => {
  const { hourCycle } = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions();
  return hourCycle === 'h23' || hourCycle === 'h24';
};

const settingsStore: Module<SettingsState, StoreState> = {
  state: () => ({
    appearance: 'system',
    conferenceTimeZone: true,
    timeFormat: 'system',
    hasPickedAppearance: false,
    hasPickedConferenceTimeZone: false,
    hasPickedTimeFormat: false,
  }),
  mutations: {
    setAppearance(state, appearance: Appearance) {
      state.appearance = appearance;
    },
    setHasPickedAppearance(state, hasPickedAppearance: boolean) {
      state.hasPickedAppearance = hasPickedAppearance;
    },
    setConferenceTimeZone(state, conferenceTimeZone: boolean) {
      state.conferenceTimeZone = conferenceTimeZone;
    },
    setHasPickedConferenceTimeZone(state, hasPickedConferenceTimeZone: boolean) {
      state.hasPickedConferenceTimeZone = hasPickedConferenceTimeZone;
    },
    setTimeFormat(state, timeFormat: TimeFormat) {
      state.timeFormat = timeFormat;
    },
    setHasPickedTimeFormat(state, hasPickedTimeFormat: boolean) {
      state.hasPickedTimeFormat = hasPickedTimeFormat;
    },
  },
  actions: {
    async loadSettings({ commit, state }) {
      const [appearance, conferenceTimeZone, timeFormat] = await Promise.all([
        Preferences.get({ key: APPEARANCE }),
        Preferences.get({ key: CONFERENCE_TIME_ZONE }),
        Preferences.get({ key: TIME_FORMAT }),
      ]);
      const savedAppearance = APPEARANCES.find((choice) => choice === appearance.value);
      if (savedAppearance && !state.hasPickedAppearance) {
        commit('setAppearance', savedAppearance);
      }
      if (conferenceTimeZone.value !== null && !state.hasPickedConferenceTimeZone) {
        commit('setConferenceTimeZone', conferenceTimeZone.value !== 'false');
      }
      const savedTimeFormat = toTimeFormat(timeFormat.value);
      if (savedTimeFormat && !state.hasPickedTimeFormat) {
        commit('setTimeFormat', savedTimeFormat);
      }
    },
    async setAppearance({ commit }, appearance: Appearance) {
      commit('setHasPickedAppearance', true);
      commit('setAppearance', appearance);
      await Preferences.set({ key: APPEARANCE, value: appearance });
    },
    async setConferenceTimeZone({ commit }, conferenceTimeZone: boolean) {
      commit('setHasPickedConferenceTimeZone', true);
      commit('setConferenceTimeZone', conferenceTimeZone);
      await Preferences.set({ key: CONFERENCE_TIME_ZONE, value: String(conferenceTimeZone) });
    },
    async setTimeFormat({ commit }, value: unknown) {
      const timeFormat = toTimeFormat(value);
      if (!timeFormat) {
        return;
      }

      commit('setHasPickedTimeFormat', true);
      commit('setTimeFormat', timeFormat);
      await Preferences.set({ key: TIME_FORMAT, value: timeFormat });
    },
  },
  getters: {
    appearance(state) {
      return state.appearance;
    },
    conferenceTimeZone(state) {
      return state.conferenceTimeZone;
    },
    timeFormat(state) {
      return state.timeFormat;
    },
    // Whether times show on a 24-hour clock, following the device when the time format is System.
    hour24(state) {
      return state.timeFormat === 'system' ? deviceUses24Hour() : state.timeFormat === '24h';
    },
    // The time zone to show schedule times in: the conference's, or the device's when the setting is off.
    scheduleTimeZone(state, _getters, rootState) {
      return state.conferenceTimeZone ? rootState.sessions.timeZone : Intl.DateTimeFormat().resolvedOptions().timeZone;
    },
  },
};

export default settingsStore;
