import type { Store } from 'vuex';
import { createStore, useStore as baseUseStore } from 'vuex';

import type { AppearanceState } from './modules/appearance';
import appearance from './modules/appearance';
import type { LocationState } from './modules/locations';
import locations from './modules/locations';
import type { SessionState } from './modules/sessions';
import sessions from './modules/sessions';
import type { SpeakerState } from './modules/speakers';
import speakers from './modules/speakers';
import type { User } from './modules/user';
import user from './modules/user';

export interface StoreState {
  locations: LocationState;
  sessions: SessionState;
  speakers: SpeakerState;
  user: User;
  appearance: AppearanceState;
}

const store = createStore<StoreState>({
  modules: {
    locations,
    sessions,
    speakers,
    user,
    appearance,
  },
  strict: process.env.NODE_ENV !== 'production',
});

export function useStore(): Store<StoreState> {
  return baseUseStore();
}

let userDataLoaded: Promise<unknown> | undefined;

/* Restores the saved login once; later calls wait for that same load. */
export function loadUserData(): Promise<unknown> {
  userDataLoaded ??= store.dispatch('loadUserData');
  return userDataLoaded;
}

export default store;
