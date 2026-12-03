import { Preferences } from '@capacitor/preferences';
import type { Module } from 'vuex';

export type Appearance = 'system' | 'light' | 'dark';

export interface AppearanceState {
  appearance: Appearance;
  // Set once the user picks an appearance in the menu, so the saved one does not replace it.
  hasPickedAppearance: boolean;
}

const APPEARANCE = 'appearance';
const APPEARANCES: Appearance[] = ['system', 'light', 'dark'];

const appearanceStore: Module<AppearanceState, {}> = {
  state: () => ({
    appearance: 'system',
    hasPickedAppearance: false,
  }),
  mutations: {
    setAppearance(state, appearance: Appearance) {
      state.appearance = appearance;
    },
    setHasPickedAppearance(state, hasPickedAppearance: boolean) {
      state.hasPickedAppearance = hasPickedAppearance;
    },
  },
  actions: {
    async loadAppearance({ commit, state }) {
      const { value } = await Preferences.get({ key: APPEARANCE });
      const saved = APPEARANCES.find((appearance) => appearance === value);
      if (saved && !state.hasPickedAppearance) {
        commit('setAppearance', saved);
      }
    },
    async setAppearance({ commit }, appearance: Appearance) {
      commit('setHasPickedAppearance', true);
      commit('setAppearance', appearance);
      await Preferences.set({ key: APPEARANCE, value: appearance });
    },
  },
  getters: {
    appearance(state) {
      return state.appearance;
    },
  },
};

export default appearanceStore;
