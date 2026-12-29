import { Preferences } from '@capacitor/preferences';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Store } from 'vuex';

import { createTestStore } from './createTestStore';

import type { StoreState } from '@/store';

let store: Store<StoreState>;

const saved = async (key: string) => (await Preferences.get({ key })).value;

beforeEach(async () => {
  await Preferences.clear();
  store = createTestStore();
});

describe('user', () => {
  it('starts logged out and before the tutorial', () => {
    expect(store.state.user).toEqual({
      pictureLocation: null,
      userName: null,
      isAuthenticated: false,
      hasSeenTutorial: false,
    });
  });

  it('logs in and saves the login', async () => {
    await store.dispatch('logIn', 'ionitron');

    expect(store.state.user.isAuthenticated).toBe(true);
    expect(store.state.user.userName).toBe('ionitron');
    expect(await saved('hasLoggedIn')).toBe('true');
    expect(await saved('username')).toBe('ionitron');
  });

  it('signs up by logging in', async () => {
    await store.dispatch('signUp', 'newbie');

    expect(store.state.user.isAuthenticated).toBe(true);
    expect(store.state.user.userName).toBe('newbie');
    expect(await saved('hasLoggedIn')).toBe('true');
    expect(await saved('username')).toBe('newbie');
  });

  it('logs out, resetting the user and forgetting the saved login', async () => {
    await store.dispatch('logIn', 'ionitron');
    await store.dispatch('updateUserPicture', 'data:image/jpeg;base64,me');

    await store.dispatch('logOut');

    expect(store.state.user).toEqual({
      pictureLocation: null,
      userName: null,
      isAuthenticated: false,
      hasSeenTutorial: false,
    });
    expect(await saved('hasLoggedIn')).toBeNull();
    expect(await saved('username')).toBeNull();
    expect(await saved('picture')).toBeNull();
  });

  it('can log in again after logging out', async () => {
    await store.dispatch('logIn', 'ionitron');
    await store.dispatch('logOut');
    await store.dispatch('logIn', 'capacitor');

    expect(store.state.user.isAuthenticated).toBe(true);
    expect(store.state.user.userName).toBe('capacitor');
  });

  it('changes and saves the username', async () => {
    await store.dispatch('logIn', 'ionitron');

    await store.dispatch('setUserName', 'capacitor');

    expect(store.state.user.userName).toBe('capacitor');
    expect(store.state.user.isAuthenticated).toBe(true);
    expect(await saved('username')).toBe('capacitor');
  });

  it('restores a saved login', async () => {
    await Preferences.set({ key: 'hasLoggedIn', value: 'true' });
    await Preferences.set({ key: 'username', value: 'ionitron' });

    await store.dispatch('loadUserData');

    expect(store.state.user.isAuthenticated).toBe(true);
    expect(store.state.user.userName).toBe('ionitron');
    expect(store.state.user.pictureLocation).toBeNull();
  });

  it('restores a saved picture with the login', async () => {
    await Preferences.set({ key: 'hasLoggedIn', value: 'true' });
    await Preferences.set({ key: 'username', value: 'ionitron' });
    await Preferences.set({ key: 'picture', value: 'data:image/jpeg;base64,me' });

    await store.dispatch('loadUserData');

    expect(store.state.user.pictureLocation).toBe('data:image/jpeg;base64,me');
  });

  it('stays logged out without a saved login', async () => {
    await store.dispatch('loadUserData');

    expect(store.state.user.isAuthenticated).toBe(false);
    expect(store.state.user.userName).toBeNull();
  });

  it('gives every store its own state', async () => {
    await store.dispatch('logIn', 'ionitron');
    await store.dispatch('addFavorite', 3);

    const other = createTestStore();

    expect(other.state.user.isAuthenticated).toBe(false);
    expect(other.state.sessions.favoriteSessions).toEqual([]);
  });

  it('saves the user picture', async () => {
    await store.dispatch('updateUserPicture', 'data:image/jpeg;base64,me');

    expect(store.state.user.pictureLocation).toBe('data:image/jpeg;base64,me');
    expect(await saved('picture')).toBe('data:image/jpeg;base64,me');
  });

  it('removes the picture when it is set to null', async () => {
    await store.dispatch('updateUserPicture', 'data:image/jpeg;base64,me');

    await store.dispatch('updateUserPicture', null);

    expect(store.state.user.pictureLocation).toBeNull();
    expect(await saved('picture')).toBeNull();
  });

  it('marks the tutorial as seen', async () => {
    await store.dispatch('sawTutorial');
    expect(store.state.user.hasSeenTutorial).toBe(true);

    await store.dispatch('setHasSeenTutorial', false);
    expect(store.state.user.hasSeenTutorial).toBe(false);
  });
});
