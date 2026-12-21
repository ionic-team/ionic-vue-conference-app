import { Preferences } from '@capacitor/preferences';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Store } from 'vuex';

import { createTestStore } from './store/createTestStore';

import type { StoreState } from '@/store';
import Signin from '@/views/Signin.vue';
import Signup from '@/views/Signup.vue';

const { navigate, mode, testStore } = vi.hoisted(() => ({
  navigate: vi.fn(),
  mode: { current: 'md' },
  testStore: { current: null as unknown },
}));

vi.mock('@/store', () => ({ useStore: () => testStore.current }));
vi.mock('@ionic/vue', async () => {
  const { ionInput, ionTags } = await import('./ionicStubs');
  return {
    ...ionTags(
      'IonPage',
      'IonHeader',
      'IonToolbar',
      'IonButtons',
      'IonMenuButton',
      'IonButton',
      'IonContent',
      'IonTitle',
      'IonIcon',
      'IonInputPasswordToggle',
      'IonItem',
      'IonList',
      'IonNote',
      'IonText',
    ),
    IonInput: ionInput('ion-input'),
    getMode: () => mode.current,
    useIonRouter: () => ({ navigate }),
  };
});

type Wrapper = ReturnType<typeof mount>;

let store: Store<StoreState>;

const fill = async (wrapper: Wrapper, username: string, password: string) => {
  await wrapper.find('input[name="username"]').setValue(username);
  await wrapper.find('input[name="password"]').setValue(password);
};

const submit = async (wrapper: Wrapper) => {
  await wrapper.find('form').trigger('submit');
  await flushPromises();
};

// Ionic shows an input's error styling (its error text, or its red label on iOS) when the input has both of these classes.
const showsError = (wrapper: Wrapper, field: string) => {
  const classes = wrapper.find(`input[name="${field}"]`).classes();
  return classes.includes('ion-touched') && classes.includes('ion-invalid');
};

// The one line under the iOS form that names the fields left empty.
const hint = (wrapper: Wrapper) => wrapper.find('ion-note.form-hint');

enableAutoUnmount(afterEach);

beforeEach(async () => {
  navigate.mockClear();
  mode.current = 'md';
  await Preferences.clear();
  store = createTestStore();
  testStore.current = store;
});

describe.each([
  { view: 'Signin', component: Signin, other: '/signup', link: 'Sign up' },
  { view: 'Signup', component: Signup, other: '/signin', link: 'Sign in' },
])('$view', ({ component, other, link }) => {
  describe.each(['md', 'ios'])('in %s mode', (current) => {
    beforeEach(() => {
      mode.current = current;
    });

    it('logs in and opens the schedule when the username and password are filled in', async () => {
      const wrapper = mount(component);
      await fill(wrapper, 'ionitron', 'secret');

      await submit(wrapper);

      expect(store.state.user.isAuthenticated).toBe(true);
      expect(store.state.user.userName).toBe('ionitron');
      expect((await Preferences.get({ key: 'username' })).value).toBe('ionitron');
      expect(navigate).toHaveBeenCalledWith('/tabs/schedule', 'root', 'push');
    });

    it.each([
      { missing: 'username and password', username: '', password: '' },
      { missing: 'username', username: '', password: 'secret' },
      { missing: 'password', username: 'ionitron', password: '' },
    ])('stays on the form without a $missing', async ({ username, password }) => {
      const wrapper = mount(component);
      await fill(wrapper, username, password);

      await submit(wrapper);

      expect(navigate).not.toHaveBeenCalled();
      expect(store.state.user.isAuthenticated).toBe(false);
      expect(showsError(wrapper, 'username')).toBe(!username);
      expect(showsError(wrapper, 'password')).toBe(!password);
    });

    it('shows a required error once the field is touched, not before', async () => {
      const wrapper = mount(component);
      expect(showsError(wrapper, 'username')).toBe(false);
      expect(showsError(wrapper, 'password')).toBe(false);

      await wrapper.find('input[name="username"]').trigger('blur');

      expect(showsError(wrapper, 'username')).toBe(true);
      expect(showsError(wrapper, 'password')).toBe(false);

      await wrapper.find('input[name="username"]').setValue('ionitron');
      expect(showsError(wrapper, 'username')).toBe(false);
    });

    it('opens the other form from its link', async () => {
      const wrapper = mount(component);

      await wrapper
        .findAll('ion-button')
        .find((button) => button.text() === link)!
        .trigger('click');

      expect(navigate).toHaveBeenCalledWith(other, 'root', 'push');
    });
  });

  it('sets the required error messages under each field in Material Design', () => {
    const wrapper = mount(component);

    expect(wrapper.find('input[name="username"]').attributes('error-text')).toBe('Username is required');
    expect(wrapper.find('input[name="password"]').attributes('error-text')).toBe('Password is required');
    expect(hint(wrapper).exists()).toBe(false);
  });

  describe('on iOS', () => {
    beforeEach(() => {
      mode.current = 'ios';
    });

    it('names every empty field in one message under the form after submitting', async () => {
      const wrapper = mount(component);
      expect(hint(wrapper).text()).toBe('');
      expect(hint(wrapper).classes()).not.toContain('form-hint-error');

      await submit(wrapper);

      expect(hint(wrapper).text()).toBe('Username and password are required');
      expect(hint(wrapper).classes()).toContain('form-hint-error');
    });

    it('drops a field from the message as soon as it is filled in', async () => {
      const wrapper = mount(component);
      await submit(wrapper);

      await wrapper.find('input[name="username"]').setValue('i');

      expect(hint(wrapper).text()).toBe('Password is required');
      expect(showsError(wrapper, 'username')).toBe(false);
      expect(showsError(wrapper, 'password')).toBe(true);

      await wrapper.find('input[name="password"]').setValue('s');

      expect(hint(wrapper).text()).toBe('');
      expect(hint(wrapper).classes()).not.toContain('form-hint-error');
    });

    it('does not show per field error text', () => {
      const wrapper = mount(component);

      expect(wrapper.find('input[name="username"]').attributes('error-text')).toBeUndefined();
    });
  });
});
