import { Preferences } from '@capacitor/preferences';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Store } from 'vuex';

import { createTestStore } from './store/createTestStore';

import type { StoreState } from '@/store';
import Account from '@/views/Account.vue';

const { navigate, alertCreate, actionSheetCreate, toastCreate, getPicture, testStore } = vi.hoisted(() => ({
  navigate: vi.fn(),
  alertCreate: vi.fn(),
  actionSheetCreate: vi.fn(),
  toastCreate: vi.fn(),
  getPicture: vi.fn(),
  testStore: { current: null as unknown },
}));

vi.mock('@/store', () => ({ useStore: () => testStore.current }));
vi.mock('@/util/picture', () => ({ getPicture }));
vi.mock('@ionic/vue', async () => ({
  ...(await import('./ionicStubs')).ionTags(
    'IonPage',
    'IonHeader',
    'IonToolbar',
    'IonButtons',
    'IonMenuButton',
    'IonContent',
    'IonAvatar',
    'IonIcon',
    'IonList',
    'IonItem',
    'IonLabel',
    'IonTitle',
  ),
  actionSheetController: { create: actionSheetCreate },
  alertController: { create: alertCreate },
  toastController: { create: toastCreate },
  useIonRouter: () => ({ navigate }),
}));

type Button = { text: string; role?: string; handler?: (data?: any) => unknown };
type AlertOptions = {
  header: string;
  message?: string;
  buttons: (string | Button)[];
  inputs: { name: string; value?: string; type?: string; placeholder?: string }[];
};

const initials =
  'https://api.dicebear.com/9.x/initials/svg?seed=ionitron&backgroundColor=e0eafc&textColor=0054e9&fontWeight=600';
const photo = 'data:image/jpeg;base64,me';

let store: Store<StoreState>;

const mountAccount = async () => {
  const wrapper = mount(Account);
  await flushPromises();
  return wrapper;
};

type Wrapper = Awaited<ReturnType<typeof mountAccount>>;

const item = (wrapper: Wrapper, text: string) => wrapper.findAll('ion-item').find((i) => i.text() === text)!;

const button = (options: { buttons: (string | Button)[] }, text: string) =>
  options.buttons.find((b): b is Button => typeof b !== 'string' && b.text === text)!;

const picture = (wrapper: Wrapper) => wrapper.find('.user-avatar img').attributes('src');

// Opens the Update Picture action sheet and gives its options.
const pictureOptions = async (wrapper: Wrapper) => {
  actionSheetCreate.mockClear();
  await item(wrapper, 'Update Picture').trigger('click');
  await flushPromises();
  return actionSheetCreate.mock.calls[0][0] as { header: string; buttons: Button[] };
};

// Opens an alert from the item with this text and gives its options.
const openAlert = async (wrapper: Wrapper, text: string) => {
  await item(wrapper, text).trigger('click');
  await flushPromises();
  return alertCreate.mock.calls[0][0] as AlertOptions;
};

enableAutoUnmount(afterEach);

beforeEach(async () => {
  vi.clearAllMocks();
  alertCreate.mockImplementation(async (options) => ({ ...options, present: vi.fn() }));
  actionSheetCreate.mockResolvedValue({ present: vi.fn() });
  toastCreate.mockResolvedValue({ present: vi.fn() });
  await Preferences.clear();
  store = createTestStore();
  testStore.current = store;
  await store.dispatch('logIn', 'ionitron');
});

describe('Account', () => {
  it('shows the username', async () => {
    const wrapper = await mountAccount();

    expect(wrapper.find('h2').text()).toBe('ionitron');
  });

  it('changes and saves the username from the alert', async () => {
    const wrapper = await mountAccount();

    await item(wrapper, 'Change Username').trigger('click');
    await flushPromises();
    const options: AlertOptions = alertCreate.mock.calls[0][0];
    expect(options.header).toBe('Change Username');
    expect(options.inputs[0]).toMatchObject({ name: 'username', value: 'ionitron' });

    const ok = options.buttons.find((b) => typeof b !== 'string' && b.text === 'Ok') as Exclude<
      AlertOptions['buttons'][number],
      string
    >;
    ok.handler!({ username: 'capacitor' });
    await flushPromises();

    expect(wrapper.find('h2').text()).toBe('capacitor');
    expect((await Preferences.get({ key: 'username' })).value).toBe('capacitor');
  });

  it('keeps the alert open and the username when Ok is tapped with an empty username', async () => {
    const wrapper = await mountAccount();

    await item(wrapper, 'Change Username').trigger('click');
    await flushPromises();
    const options: AlertOptions = alertCreate.mock.calls[0][0];
    const ok = options.buttons.find((b) => typeof b !== 'string' && b.text === 'Ok') as Exclude<
      AlertOptions['buttons'][number],
      string
    >;
    expect(ok.handler!({ username: '   ' })).toBe(false);
    await flushPromises();

    expect(wrapper.find('h2').text()).toBe('ionitron');
    expect((await Preferences.get({ key: 'username' })).value).toBe('ionitron');
  });

  it('shows the initials of the username until a picture is picked', async () => {
    const wrapper = await mountAccount();

    expect(picture(wrapper)).toBe(initials);
  });

  it('shows the picture the user picked', async () => {
    await store.dispatch('updateUserPicture', photo);
    const wrapper = await mountAccount();

    expect(picture(wrapper)).toBe(photo);
  });

  it('offers to take or choose a photo', async () => {
    const wrapper = await mountAccount();

    const options = await pictureOptions(wrapper);

    expect(options.header).toBe('Update Picture');
    expect(options.buttons.map((b) => b.text)).toEqual(['Take Photo', 'Choose from Library', 'Cancel']);
  });

  it('opens the picture options when the picture is tapped', async () => {
    const wrapper = await mountAccount();

    await wrapper.find('button.user-avatar-button').trigger('click');
    await flushPromises();

    expect(actionSheetCreate).toHaveBeenCalledTimes(1);
  });

  it('offers the initials again once the user has picked a picture', async () => {
    await store.dispatch('updateUserPicture', photo);
    const wrapper = await mountAccount();

    const options = await pictureOptions(wrapper);
    expect(options.buttons.map((b) => b.text)).toEqual(['Take Photo', 'Choose from Library', 'Use Initials', 'Cancel']);

    await button(options, 'Use Initials').handler!();
    await flushPromises();

    expect(picture(wrapper)).toBe(initials);
    expect((await Preferences.get({ key: 'picture' })).value).toBeNull();
  });

  it.each([
    { option: 'Take Photo', source: 'camera' },
    { option: 'Choose from Library', source: 'library' },
  ])('saves the photo from $option', async ({ option, source }) => {
    getPicture.mockResolvedValue(photo);
    const wrapper = await mountAccount();

    await button(await pictureOptions(wrapper), option).handler!();
    await flushPromises();

    expect(getPicture).toHaveBeenCalledWith(source);
    expect(picture(wrapper)).toBe(photo);
    expect((await Preferences.get({ key: 'picture' })).value).toBe(photo);
  });

  it('keeps the current picture when the camera is closed without a photo', async () => {
    getPicture.mockResolvedValue(null);
    const wrapper = await mountAccount();

    await button(await pictureOptions(wrapper), 'Take Photo').handler!();
    await flushPromises();

    expect(picture(wrapper)).toBe(initials);
  });

  describe('change password', () => {
    it('asks for the new password twice', async () => {
      const wrapper = await mountAccount();

      const options = await openAlert(wrapper, 'Change Password');

      expect(options.header).toBe('Change Password');
      expect(options.inputs.map((input) => [input.name, input.type, input.placeholder])).toEqual([
        ['password', 'password', 'New Password'],
        ['confirm', 'password', 'Confirm Password'],
      ]);
    });

    it('keeps the alert open until a new password is entered', async () => {
      const wrapper = await mountAccount();
      await openAlert(wrapper, 'Change Password');
      const alert = await alertCreate.mock.results[0].value;

      expect(button(alert, 'Ok').handler!({ password: '', confirm: '' })).toBe(false);
      expect(alert.message).toBe('Enter a new password');
      expect(toastCreate).not.toHaveBeenCalled();
    });

    it('keeps the alert open when the passwords do not match', async () => {
      const wrapper = await mountAccount();
      await openAlert(wrapper, 'Change Password');
      const alert = await alertCreate.mock.results[0].value;

      expect(button(alert, 'Ok').handler!({ password: 'secret', confirm: 'secert' })).toBe(false);
      expect(alert.message).toBe('The passwords do not match');
      expect(toastCreate).not.toHaveBeenCalled();
    });

    it('confirms the change when the passwords match', async () => {
      const wrapper = await mountAccount();
      await openAlert(wrapper, 'Change Password');
      const alert = await alertCreate.mock.results[0].value;

      expect(button(alert, 'Ok').handler!({ password: 'secret', confirm: 'secret' })).toBe(true);
      await flushPromises();

      expect(toastCreate).toHaveBeenCalledWith({ message: 'Your password has been changed.', duration: 3000 });
    });
  });

  it('asks before signing out, then forgets the picture and opens the sign in page', async () => {
    await store.dispatch('updateUserPicture', photo);
    const wrapper = await mountAccount();

    const options = await openAlert(wrapper, 'Sign Out');
    expect(options.header).toBe('Sign Out?');
    await button(options, 'Sign Out').handler!();
    await flushPromises();

    expect(store.state.user.isAuthenticated).toBe(false);
    expect((await Preferences.get({ key: 'hasLoggedIn' })).value).toBeNull();
    expect((await Preferences.get({ key: 'picture' })).value).toBeNull();
    expect(navigate).toHaveBeenCalledWith('/signin', 'root', 'push');
  });

  it('stays signed in when signing out is canceled', async () => {
    const wrapper = await mountAccount();

    const options = await openAlert(wrapper, 'Sign Out');

    expect(button(options, 'Cancel')).toMatchObject({ role: 'cancel' });
    expect(store.state.user.isAuthenticated).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('opens support', async () => {
    const wrapper = await mountAccount();

    await item(wrapper, 'Support').trigger('click');

    expect(navigate).toHaveBeenCalledWith('/support', 'root', 'push');
  });
});
