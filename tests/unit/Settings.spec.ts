import { Preferences } from '@capacitor/preferences';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Store } from 'vuex';

import { createTestStore } from './store/createTestStore';

import type { StoreState } from '@/store';
import Settings from '@/views/Settings.vue';

const { alertCreate, testStore } = vi.hoisted(() => ({
  alertCreate: vi.fn(),
  testStore: { current: null as unknown },
}));

vi.mock('@/store', () => ({ useStore: () => testStore.current }));
vi.mock('@ionic/vue', async () => {
  const { defineComponent, h } = await import('vue');
  return {
    // The tests run in Material Design mode.
    getMode: () => 'md',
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
      'IonIcon',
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
    alertController: { create: alertCreate },
  };
});

type AlertOptions = {
  header: string;
  message: string;
  buttons: { text: string; role: string; handler?: () => void }[];
};

let store: Store<StoreState>;

const mountSettings = async () => {
  const wrapper = mount(Settings);
  await flushPromises();
  return wrapper;
};

const radioGroup = (wrapper: Awaited<ReturnType<typeof mountSettings>>) => wrapper.find('ion-radio-group');
const radio = (wrapper: Awaited<ReturnType<typeof mountSettings>>, label: string) =>
  wrapper.findAll('ion-radio').find((radio) => radio.text() === label)!;
const toggle = (wrapper: Awaited<ReturnType<typeof mountSettings>>) => wrapper.find('label.toggle');
const toggleInput = (wrapper: Awaited<ReturnType<typeof mountSettings>>) =>
  wrapper.find<HTMLInputElement>('label.toggle input');

const item = (wrapper: Awaited<ReturnType<typeof mountSettings>>, text: string) =>
  wrapper.findAll('ion-item').find((candidate) => candidate.text().includes(text))!;
const clearFavoritesItem = (wrapper: Awaited<ReturnType<typeof mountSettings>>) => item(wrapper, 'Clear Favorites');

// Opens the Clear Favorites alert and returns what it was created with.
const openClearFavorites = async (wrapper: Awaited<ReturnType<typeof mountSettings>>) => {
  await clearFavoritesItem(wrapper).trigger('click');
  await flushPromises();
  const [options] = alertCreate.mock.calls[0] as [AlertOptions];
  return { ...options, button: (text: string) => options.buttons.find((button) => button.text === text)! };
};

enableAutoUnmount(afterEach);

beforeEach(async () => {
  alertCreate.mockReset();
  alertCreate.mockResolvedValue({ present: vi.fn() });
  await Preferences.clear();
  store = createTestStore();
  testStore.current = store;
});

describe('Settings', () => {
  it('lists the appearance choices with the current one selected', async () => {
    const wrapper = await mountSettings();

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

  it('shows the conference time zone setting turned on', async () => {
    const wrapper = await mountSettings();

    expect(toggle(wrapper).text()).toBe('Use conference time zone');
    expect(toggleInput(wrapper).element.checked).toBe(true);
  });

  it('turns the conference time zone off when the toggle is turned off', async () => {
    const wrapper = await mountSettings();

    await toggleInput(wrapper).setValue(false);
    await flushPromises();

    expect(store.getters.conferenceTimeZone).toBe(false);
    expect(toggleInput(wrapper).element.checked).toBe(false);
  });

  it('lists the time formats with System selected', async () => {
    const wrapper = await mountSettings();

    expect(wrapper.find('ion-select').attributes('label')).toBe('Time Format');
    expect(wrapper.findAll('ion-select-option').map((option) => option.text())).toEqual([
      'System',
      '12-hour',
      '24-hour',
    ]);
    expect(wrapper.find('ion-select').attributes('value')).toBe('system');
  });

  it('changes the time format when one is picked', async () => {
    const wrapper = await mountSettings();
    const select = wrapper.find<HTMLSelectElement>('ion-select select');
    select.element.append(new Option('24-hour', '24h'));

    await select.setValue('24h');
    await flushPromises();

    expect(store.getters.timeFormat).toBe('24h');
    expect(wrapper.find('ion-select').attributes('value')).toBe('24h');
  });

  it('disables Clear Favorites when there are no favorites', async () => {
    const wrapper = await mountSettings();

    expect(clearFavoritesItem(wrapper).attributes('disabled')).toBe('true');
  });

  it('clears the favorites after the user confirms', async () => {
    await store.dispatch('addFavorite', 1);
    await store.dispatch('addFavorite', 2);
    const wrapper = await mountSettings();
    expect(clearFavoritesItem(wrapper).attributes('disabled')).toBe('false');

    const alert = await openClearFavorites(wrapper);

    expect(alert.header).toBe('Clear Favorites');
    expect(alert.message).toBe('Remove all 2 favorite sessions?');
    expect(alert.button('Clear').role).toBe('destructive');
    expect(store.state.sessions.favoriteSessions).toEqual([1, 2]);
    alert.button('Clear').handler!();
    await flushPromises();

    expect(store.state.sessions.favoriteSessions).toEqual([]);
    expect(clearFavoritesItem(wrapper).attributes('disabled')).toBe('true');
  });

  it('keeps the favorites when the user cancels', async () => {
    await store.dispatch('addFavorite', 1);
    const wrapper = await mountSettings();

    const alert = await openClearFavorites(wrapper);

    expect(alert.message).toBe('Remove your favorite session?');
    expect(alert.button('Cancel').role).toBe('cancel');
    expect(alert.button('Cancel').handler).toBeUndefined();
    expect(store.state.sessions.favoriteSessions).toEqual([1]);
  });

  it('shows the Ionic version and links to the source code and license', async () => {
    const wrapper = await mountSettings();

    expect(item(wrapper, 'Ionic Framework').find('ion-note').text()).toMatch(/^\d+\.\d+\.\d+/);
    expect(item(wrapper, 'Source Code').attributes()).toMatchObject({
      href: 'https://github.com/ionic-team/ionic-vue-conference-app',
      target: '_blank',
      rel: 'noopener',
    });
    expect(item(wrapper, 'License').attributes('href')).toBe(
      'https://github.com/ionic-team/ionic-vue-conference-app/blob/main/LICENSE',
    );
    expect(item(wrapper, 'License').find('ion-note').text()).toBe('MIT');
  });
});
