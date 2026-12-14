import { Preferences } from '@capacitor/preferences';
import type { VueWrapper } from '@vue/test-utils';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Store } from 'vuex';

import { createTestStore } from './store/createTestStore';

import type { StoreState } from '@/store';
import Settings from '@/views/Settings.vue';

const { actionSheetCreate, alertCreate, mode, testStore } = vi.hoisted(() => ({
  actionSheetCreate: vi.fn(),
  alertCreate: vi.fn(),
  mode: { current: 'md' },
  testStore: { current: null as unknown },
}));

vi.mock('@/store', () => ({ useStore: () => testStore.current }));
vi.mock('@ionic/vue', async () => {
  const { defineComponent, h } = await import('vue');
  return {
    getMode: () => mode.current,
    ...(await import('./ionicStubs')).ionTags(
      'IonPage',
      'IonHeader',
      'IonToolbar',
      'IonButtons',
      'IonMenuButton',
      'IonTitle',
      'IonContent',
      'IonList',
      'IonListHeader',
      'IonItem',
      'IonLabel',
      'IonNote',
      'IonRadio',
      'IonSelectOption',
    ),
    // Shows the picked value and picks the value of a radio that is clicked.
    IonRadioGroup: defineComponent({
      props: { modelValue: String },
      emits: ['update:modelValue'],
      setup:
        (props, { emit, slots }) =>
        () =>
          h(
            'ion-radio-group',
            {
              value: props.modelValue,
              onClick: (event: Event) =>
                emit('update:modelValue', (event.target as HTMLElement).closest('ion-radio')?.getAttribute('value')),
            },
            slots.default?.(),
          ),
    }),
    // Shows the picked value; tests pick one by setting the value of the select inside.
    IonSelect: defineComponent({
      props: { modelValue: String },
      emits: ['update:modelValue'],
      setup:
        (props, { emit, slots }) =>
        () =>
          h('ion-select', { value: props.modelValue }, [
            h('select', {
              value: props.modelValue,
              onChange: (event: Event) => emit('update:modelValue', (event.target as HTMLSelectElement).value),
            }),
            slots.default?.(),
          ]),
    }),
    IonToggle: defineComponent({
      props: { modelValue: Boolean },
      emits: ['update:modelValue'],
      setup:
        (props, { emit, slots }) =>
        () =>
          h('label', { class: 'toggle' }, [
            h('input', {
              type: 'checkbox',
              role: 'switch',
              checked: props.modelValue,
              onChange: (event: Event) => emit('update:modelValue', (event.target as HTMLInputElement).checked),
            }),
            slots.default?.(),
          ]),
    }),
    actionSheetController: { create: actionSheetCreate },
    alertController: { create: alertCreate },
  };
});

type Button = { text: string; role?: string; handler?: (value?: string) => void };
type AlertOptions = {
  header: string;
  message?: string;
  inputs?: { label: string; value: string; checked: boolean }[];
  buttons: Button[];
};
type ActionSheetOptions = { header: string; buttons: Button[] };

let store: Store<StoreState>;

const mountSettings = async () => {
  const wrapper = mount(Settings);
  await flushPromises();
  return wrapper;
};

type Wrapper = VueWrapper;

const toggle = (wrapper: Wrapper) => wrapper.find('label.toggle');
const toggleInput = (wrapper: Wrapper) => wrapper.find<HTMLInputElement>('label.toggle input');

const item = (wrapper: Wrapper, text: string) =>
  wrapper.findAll('ion-item').find((candidate) => candidate.text().includes(text))!;
// The value shown under a Material Design row's title.
const summary = (wrapper: Wrapper, text: string) => item(wrapper, text).find('p').text();

// Clicks a row and returns what the alert it opens was created with.
const openAlert = async (wrapper: Wrapper, text: string) => {
  await item(wrapper, text).trigger('click');
  await flushPromises();
  const [options] = alertCreate.mock.calls[0] as [AlertOptions];
  return { ...options, button: (text: string) => options.buttons.find((button) => button.text === text)! };
};

enableAutoUnmount(afterEach);

beforeEach(async () => {
  alertCreate.mockReset();
  alertCreate.mockResolvedValue({ present: vi.fn() });
  actionSheetCreate.mockReset();
  actionSheetCreate.mockResolvedValue({ present: vi.fn() });
  await Preferences.clear();
  store = createTestStore();
  testStore.current = store;
});

describe('Settings in Material Design mode', () => {
  beforeEach(() => {
    mode.current = 'md';
  });

  it('shows the theme with the current choice under it', async () => {
    const wrapper = await mountSettings();

    expect(wrapper.find('ion-content').attributes('color')).toBeUndefined();
    expect(wrapper.findAll('ion-list-header.category-header').map((header) => header.text())).toEqual([
      'Appearance',
      'Schedule',
      'About',
    ]);
    expect(wrapper.find('ion-radio-group').exists()).toBe(false);
    expect(summary(wrapper, 'Theme')).toBe('System default');
  });

  it('changes the theme from the dialog', async () => {
    const wrapper = await mountSettings();

    const alert = await openAlert(wrapper, 'Theme');

    expect(alert.header).toBe('Theme');
    expect(alert.inputs?.map(({ label, checked }) => ({ label, checked }))).toEqual([
      { label: 'System default', checked: true },
      { label: 'Light', checked: false },
      { label: 'Dark', checked: false },
    ]);
    expect(alert.button('Cancel').role).toBe('cancel');
    alert.button('OK').handler!('dark');
    await flushPromises();

    expect(store.getters.appearance).toBe('dark');
    expect(summary(wrapper, 'Theme')).toBe('Dark');
  });

  it('shows the conference time zone setting turned on with a note', async () => {
    const wrapper = await mountSettings();

    expect(toggle(wrapper).text()).toBe('Use conference time zone');
    expect(toggle(wrapper).attributes('helper-text')).toBe("Turn off to show times in this device's time zone.");
    expect(toggleInput(wrapper).element.checked).toBe(true);
  });

  it('turns the conference time zone off when the toggle is turned off', async () => {
    const wrapper = await mountSettings();

    await toggleInput(wrapper).setValue(false);
    await flushPromises();

    expect(store.getters.conferenceTimeZone).toBe(false);
    expect(toggleInput(wrapper).element.checked).toBe(false);
  });

  it('shows the time format with the current choice under it', async () => {
    const wrapper = await mountSettings();

    expect(wrapper.find('ion-select').exists()).toBe(false);
    expect(summary(wrapper, 'Time format')).toBe('System default');
  });

  it('changes the time format from the dialog', async () => {
    const wrapper = await mountSettings();

    const alert = await openAlert(wrapper, 'Time format');

    expect(alert.header).toBe('Time format');
    expect(alert.inputs?.map(({ label }) => label)).toEqual(['System default', '12-hour', '24-hour']);
    alert.button('OK').handler!('24h');
    await flushPromises();

    expect(store.getters.timeFormat).toBe('24h');
    expect(summary(wrapper, 'Time format')).toBe('24-hour');
  });

  it('disables Clear favorites when there are no favorites', async () => {
    const wrapper = await mountSettings();

    expect(item(wrapper, 'Clear favorites').attributes('disabled')).toBe('true');
    expect(summary(wrapper, 'Clear favorites')).toBe('No favorite sessions');
  });

  it('counts a single favorite session', async () => {
    await store.dispatch('addFavorite', 1);
    const wrapper = await mountSettings();

    expect(summary(wrapper, 'Clear favorites')).toBe('1 favorite session');
  });

  it('clears the favorites after the user confirms', async () => {
    await store.dispatch('addFavorite', 1);
    await store.dispatch('addFavorite', 2);
    const wrapper = await mountSettings();
    expect(item(wrapper, 'Clear favorites').attributes('disabled')).toBe('false');
    expect(summary(wrapper, 'Clear favorites')).toBe('2 favorite sessions');

    const alert = await openAlert(wrapper, 'Clear favorites');

    expect(actionSheetCreate).not.toHaveBeenCalled();
    expect(alert.header).toBe('Clear favorites?');
    expect(alert.message).toBe('All 2 favorite sessions will be removed.');
    expect(alert.button('Clear').role).toBe('destructive');
    expect(store.state.sessions.favoriteSessions).toEqual([1, 2]);
    alert.button('Clear').handler!();
    await flushPromises();

    expect(store.state.sessions.favoriteSessions).toEqual([]);
    expect(item(wrapper, 'Clear favorites').attributes('disabled')).toBe('true');
  });

  it('keeps the favorites when the user cancels', async () => {
    await store.dispatch('addFavorite', 1);
    const wrapper = await mountSettings();

    const alert = await openAlert(wrapper, 'Clear favorites');

    expect(alert.message).toBe('Your favorite session will be removed.');
    expect(alert.button('Cancel').role).toBe('cancel');
    expect(alert.button('Cancel').handler).toBeUndefined();
    expect(store.state.sessions.favoriteSessions).toEqual([1]);
  });

  it('shows the Ionic version and links to the source code and license', async () => {
    const wrapper = await mountSettings();

    expect(summary(wrapper, 'Ionic Framework')).toMatch(/^\d+\.\d+\.\d+/);
    expect(item(wrapper, 'Source code').attributes()).toMatchObject({
      href: 'https://github.com/ionic-team/ionic-vue-conference-app',
      target: '_blank',
      rel: 'noopener',
    });
    expect(summary(wrapper, 'Source code')).toBe('github.com/ionic-team/ionic-vue-conference-app');
    expect(item(wrapper, 'License').attributes()).toMatchObject({
      href: 'https://github.com/ionic-team/ionic-vue-conference-app/blob/main/LICENSE',
      target: '_blank',
      rel: 'noopener',
    });
    expect(summary(wrapper, 'License')).toBe('MIT');
  });
});

describe('Settings in iOS mode', () => {
  beforeEach(() => {
    mode.current = 'ios';
  });

  const radioGroup = (wrapper: Wrapper) => wrapper.find('ion-radio-group');
  const radio = (wrapper: Wrapper, label: string) =>
    wrapper.findAll('ion-radio').find((radio) => radio.text() === label)!;

  it('groups the settings under titles outside each list', async () => {
    const wrapper = await mountSettings();

    expect(wrapper.find('ion-content').attributes('color')).toBe('light');
    expect(wrapper.findAll('ion-list-header.group-header').map((header) => header.text())).toEqual([
      'Appearance',
      'Schedule',
      'About',
    ]);
    expect(wrapper.findAll('ion-list ion-list-header')).toHaveLength(0);
    expect(wrapper.findAll('ion-list').every((list) => list.attributes('inset') === '')).toBe(true);
  });

  it('lists the appearance choices with the current one checked', async () => {
    const wrapper = await mountSettings();

    expect(radioGroup(wrapper).attributes('aria-labelledby')).toBe('appearance-header');
    expect(wrapper.find('#appearance-header').text()).toBe('Appearance');
    expect(wrapper.findAll('ion-radio').map((radio) => radio.text())).toEqual(['System', 'Light', 'Dark']);
    expect(radioGroup(wrapper).attributes('value')).toBe('system');
  });

  it('changes the appearance when a choice is picked', async () => {
    const wrapper = await mountSettings();

    await radio(wrapper, 'Dark').trigger('click');
    await flushPromises();

    expect(store.getters.appearance).toBe('dark');
    expect(radioGroup(wrapper).attributes('value')).toBe('dark');
  });

  it('picks the time format from a popover menu', async () => {
    const wrapper = await mountSettings();

    expect(wrapper.find('ion-select').attributes()).toMatchObject({ label: 'Time Format', interface: 'popover' });
    expect(wrapper.findAll('ion-select-option').map((option) => option.text())).toEqual([
      'System',
      '12-hour',
      '24-hour',
    ]);
    expect(wrapper.find('ion-select').attributes('value')).toBe('system');

    const select = wrapper.find<HTMLSelectElement>('ion-select select');
    select.element.append(new Option('24-hour', '24h'));
    await select.setValue('24h');
    await flushPromises();

    expect(store.getters.timeFormat).toBe('24h');
    expect(wrapper.find('ion-select').attributes('value')).toBe('24h');
  });

  it('explains the conference time zone setting below its group', async () => {
    const wrapper = await mountSettings();

    expect(toggle(wrapper).text()).toBe('Use Conference Time Zone');
    expect(toggle(wrapper).attributes('helper-text')).toBeUndefined();
    expect(toggleInput(wrapper).element.checked).toBe(true);
    expect(wrapper.find('ion-note.group-footer').text()).toBe("Turn off to show times in this device's time zone.");
  });

  it('disables Clear Favorites when there are no favorites', async () => {
    const wrapper = await mountSettings();

    expect(item(wrapper, 'Clear Favorites').attributes('disabled')).toBe('true');
    expect(item(wrapper, 'Clear Favorites').find('ion-label').attributes('color')).toBe('danger');
  });

  it('confirms Clear Favorites with an action sheet', async () => {
    await store.dispatch('addFavorite', 1);
    await store.dispatch('addFavorite', 2);
    const wrapper = await mountSettings();

    await item(wrapper, 'Clear Favorites').trigger('click');
    await flushPromises();
    const [actionSheet] = actionSheetCreate.mock.calls[0] as [ActionSheetOptions];

    expect(alertCreate).not.toHaveBeenCalled();
    expect(actionSheet.header).toBe('This removes all 2 favorite sessions.');
    expect(actionSheet.buttons.map(({ text, role }) => ({ text, role }))).toEqual([
      { text: 'Clear Favorites', role: 'destructive' },
      { text: 'Cancel', role: 'cancel' },
    ]);
    expect(store.state.sessions.favoriteSessions).toEqual([1, 2]);
    actionSheet.buttons[0].handler!();
    await flushPromises();

    expect(store.state.sessions.favoriteSessions).toEqual([]);
    expect(item(wrapper, 'Clear Favorites').attributes('disabled')).toBe('true');
  });

  it('names a single favorite session in the action sheet', async () => {
    await store.dispatch('addFavorite', 1);
    const wrapper = await mountSettings();

    await item(wrapper, 'Clear Favorites').trigger('click');
    await flushPromises();
    const [actionSheet] = actionSheetCreate.mock.calls[0] as [ActionSheetOptions];

    expect(actionSheet.header).toBe('This removes your favorite session.');
  });

  it('shows the Ionic version and license at the end of their rows', async () => {
    const wrapper = await mountSettings();

    expect(item(wrapper, 'Ionic Framework').find('ion-note[slot="end"]').text()).toMatch(/^\d+\.\d+\.\d+/);
    expect(item(wrapper, 'Source Code').attributes()).toMatchObject({
      href: 'https://github.com/ionic-team/ionic-vue-conference-app',
      target: '_blank',
      rel: 'noopener',
    });
    expect(item(wrapper, 'License').attributes('href')).toBe(
      'https://github.com/ionic-team/ionic-vue-conference-app/blob/main/LICENSE',
    );
    expect(item(wrapper, 'License').find('ion-note[slot="end"]').text()).toBe('MIT');
  });
});
