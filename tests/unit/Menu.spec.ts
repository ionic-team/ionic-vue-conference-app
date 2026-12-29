import { Preferences } from '@capacitor/preferences';
import { menuController } from '@ionic/vue';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Store } from 'vuex';

import { createTestStore } from './store/createTestStore';

import Menu from '@/components/Menu.vue';
import type { StoreState } from '@/store';

const { push, testStore } = vi.hoisted(() => ({
  push: vi.fn().mockResolvedValue(undefined),
  testStore: { current: null as unknown },
}));

vi.mock('@/store', () => ({ useStore: () => testStore.current }));
vi.mock('@/router', () => ({
  default: { push, currentRoute: { value: { path: '/tabs/schedule' } } },
}));
vi.mock('@ionic/vue', async () => ({
  ...(await import('./ionicStubs')).ionTags(
    'IonAvatar',
    'IonCard',
    'IonContent',
    'IonIcon',
    'IonItem',
    'IonLabel',
    'IonList',
    'IonListHeader',
    'IonMenu',
    'IonMenuToggle',
  ),
  menuController: { enable: vi.fn().mockResolvedValue(undefined) },
}));

type Wrapper = ReturnType<typeof mount>;

// The labels of the page items in the menu's lists, in order.
const itemLabels = (wrapper: Wrapper) => wrapper.findAll('ion-list ion-label').map((label) => label.text());

// The menu item with this label.
const menuItem = (wrapper: Wrapper, label: string) =>
  wrapper.findAll('ion-list ion-item').find((item) => item.text() === label)!;

const initials = (username: string) =>
  `https://api.dicebear.com/9.x/initials/svg?seed=${username}&backgroundColor=e0eafc&textColor=0054e9&fontWeight=600`;

enableAutoUnmount(afterEach);

describe('Menu', () => {
  let store: Store<StoreState>;

  beforeEach(async () => {
    push.mockClear();
    vi.mocked(menuController.enable).mockClear();
    await Preferences.clear();
    store = createTestStore();
    testStore.current = store;
  });

  it('shows the conference and its dates at the top', async () => {
    const wrapper = mount(Menu);
    store.commit('updateSchedule', [{ date: '2047-05-15' }, { date: '2047-05-16' }, { date: '2047-05-17' }]);
    await flushPromises();

    expect(wrapper.find('.menu-brand h2').text()).toBe('Ionic Conference');
    expect(wrapper.find('.menu-brand p').text()).toBe('May 15–17, 2047 · Madison, WI');
  });

  it('shows a card to sign in while logged out', () => {
    const wrapper = mount(Menu);

    const guest = wrapper.find('.menu-account .menu-guest');
    expect(guest.text()).toBe('Sign InSave your favorites');
    expect(guest.attributes('router-link')).toBe('/signin');
    expect(wrapper.find('.menu-user').exists()).toBe(false);
  });

  it('groups the menu into Conference and App', () => {
    const wrapper = mount(Menu);

    expect(wrapper.findAll('ion-list-header').map((header) => header.text())).toEqual(['Conference', 'App']);
    expect(itemLabels(wrapper)).toEqual([
      'Schedule',
      'Speakers',
      'Map',
      'About',
      'Settings',
      'Support',
      'Show Tutorial',
    ]);
    expect(menuItem(wrapper, 'Settings').attributes('router-link')).toBe('/settings');
  });

  it('shows who is logged in at the top and Sign Out at the bottom', async () => {
    const wrapper = mount(Menu);

    await store.dispatch('logIn', 'ionitron');
    await flushPromises();

    const user = wrapper.find('.menu-account .menu-user');
    expect(user.find('h2').text()).toBe('ionitron');
    expect(user.find('p').text()).toBe('View account');
    expect(user.attributes('router-link')).toBe('/account');
    expect(user.find('img').attributes('src')).toBe(initials('ionitron'));
    expect(wrapper.find('.menu-guest').exists()).toBe(false);
    expect(itemLabels(wrapper)).toEqual([
      'Schedule',
      'Speakers',
      'Map',
      'About',
      'Settings',
      'Support',
      'Show Tutorial',
      'Sign Out',
    ]);
  });

  it('follows a username change and a new picture', async () => {
    await store.dispatch('logIn', 'ionitron');
    const wrapper = mount(Menu);

    await store.dispatch('setUserName', 'capacitor');
    await store.dispatch('updateUserPicture', 'data:image/jpeg;base64,me');
    await flushPromises();

    expect(wrapper.find('.menu-user h2').text()).toBe('capacitor');
    expect(wrapper.find('.menu-user img').attributes('src')).toBe('data:image/jpeg;base64,me');
  });

  it('logs out and opens the schedule', async () => {
    await store.dispatch('logIn', 'ionitron');
    const wrapper = mount(Menu);

    await menuItem(wrapper, 'Sign Out').trigger('click');
    await flushPromises();

    expect(store.state.user.isAuthenticated).toBe(false);
    expect((await Preferences.get({ key: 'hasLoggedIn' })).value).toBeNull();
    expect(push).toHaveBeenCalledWith('/tabs/schedule');
    expect(itemLabels(wrapper)).not.toContain('Sign Out');
    expect(wrapper.find('.menu-guest').exists()).toBe(true);
  });

  it('resets the tutorial flag when opening the tutorial', async () => {
    await Preferences.set({ key: 'ion_did_tutorial', value: 'true' });
    const wrapper = mount(Menu);
    await flushPromises();

    await menuItem(wrapper, 'Show Tutorial').trigger('click');
    await flushPromises();

    expect((await Preferences.get({ key: 'ion_did_tutorial' })).value).toBe('false');
    expect(push).toHaveBeenCalledWith('/tutorial');
    expect(menuController.enable).toHaveBeenCalledWith(false);
  });

  it('keeps the tutorial flag and the menu when the tutorial does not open', async () => {
    await Preferences.set({ key: 'ion_did_tutorial', value: 'true' });
    /* Vue Router resolves with a navigation failure when a guard cancels the navigation. */
    push.mockResolvedValueOnce(new Error('Navigation aborted'));
    const wrapper = mount(Menu);
    await flushPromises();

    await menuItem(wrapper, 'Show Tutorial').trigger('click');
    await flushPromises();

    expect((await Preferences.get({ key: 'ion_did_tutorial' })).value).toBe('true');
    expect(menuController.enable).not.toHaveBeenCalledWith(false);
  });
});
