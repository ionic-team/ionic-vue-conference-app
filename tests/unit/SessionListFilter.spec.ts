import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import { GENERAL_FILTER } from '@/store/modules/sessions';
import SessionListFilter from '@/views/SessionListFilter.vue';

const { dismiss, store } = vi.hoisted(() => ({
  dismiss: vi.fn(),
  store: {
    state: { sessions: { isFirstLoad: false, categoryFilters: [] as string[] } },
    commit: vi.fn(),
  },
}));

vi.mock('@/store', () => ({ default: store }));

vi.mock('@ionic/vue', async () => ({
  // The tests run in Material Design mode.
  getMode: () => 'md',
  ...(await import('./ionicStubs')).ionTags(
    'IonPage',
    'IonHeader',
    'IonToolbar',
    'IonButtons',
    'IonButton',
    'IonContent',
    'IonList',
    'IonIcon',
    'IonItem',
    'IonTitle',
    'IonListHeader',
    'IonFooter',
  ),
  IonCheckbox: defineComponent({
    props: { modelValue: Boolean },
    emits: ['update:modelValue'],
    setup:
      (props, { emit, slots }) =>
      () =>
        h('label', [
          h('input', {
            type: 'checkbox',
            checked: props.modelValue,
            onChange: (event: Event) => emit('update:modelValue', (event.target as HTMLInputElement).checked),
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
  modalController: { dismiss },
}));

const allCategories = [{ name: 'Community' }, { name: 'Ionic' }, { name: 'Vue' }];

const mountFilter = async (favoritesOnly = false) => {
  const wrapper = mount(SessionListFilter, { props: { allCategories, favoritesOnly } });
  await flushPromises();
  return wrapper;
};

const categoryLabels = (wrapper: Awaited<ReturnType<typeof mountFilter>>) => wrapper.findAll('label:not(.toggle)');

const favoritesOnlySwitch = (wrapper: Awaited<ReturnType<typeof mountFilter>>) =>
  wrapper.find<HTMLInputElement>('label.toggle input');

const checkedCategories = (wrapper: Awaited<ReturnType<typeof mountFilter>>) =>
  categoryLabels(wrapper)
    .filter((label) => (label.find('input').element as HTMLInputElement).checked)
    .map((label) => label.text());

const clickButton = async (wrapper: Awaited<ReturnType<typeof mountFilter>>, text: string) => {
  await wrapper
    .findAll('ion-button')
    .find((button) => button.text() === text)!
    .trigger('click');
};

enableAutoUnmount(afterEach);

beforeEach(() => {
  vi.clearAllMocks();
  store.state.sessions.isFirstLoad = false;
  store.state.sessions.categoryFilters = [GENERAL_FILTER, 'Community', 'Vue'];
});

describe('SessionListFilter', () => {
  it('lists General and every category alphabetically, and checks the included ones', async () => {
    const wrapper = await mountFilter();

    expect(wrapper.find('ion-list-header').text()).toBe('Categories');
    expect(categoryLabels(wrapper).map((label) => label.text())).toEqual(['Community', 'General', 'Ionic', 'Vue']);
    expect(wrapper.findAll('ion-item[data-category]').map((item) => item.attributes('data-category'))).toEqual([
      'community',
      'general',
      'ionic',
      'vue',
    ]);
    expect(checkedCategories(wrapper)).toEqual(['Community', 'General', 'Vue']);
  });

  it('shows a dot in the category color for General and every category', async () => {
    const wrapper = await mountFilter();
    const items = wrapper.findAll('ion-item[data-category]');

    expect(items.map((item) => item.find('.category-dot').exists())).toEqual([true, true, true, true]);
    expect(items.some((item) => item.find('ion-icon').exists())).toBe(false);
    expect(items[0].attributes('style')).toContain('--category-color: var(--ion-color-community)');
    expect(items[1].attributes('style')).toContain('--category-color: var(--ion-color-general)');
  });

  it('leaves General unchecked when it is not included', async () => {
    store.state.sessions.categoryFilters = ['Community', 'Vue'];

    const wrapper = await mountFilter();

    expect(checkedCategories(wrapper)).toEqual(['Community', 'Vue']);
  });

  it('checks every category on the first load', async () => {
    store.state.sessions.isFirstLoad = true;

    const wrapper = await mountFilter();

    expect(checkedCategories(wrapper)).toEqual(['Community', 'General', 'Ionic', 'Vue']);
    expect(store.commit).toHaveBeenCalledWith('setFirstLoad', false);
  });

  it('dismisses with the checked categories when Done is tapped', async () => {
    const wrapper = await mountFilter();

    await categoryLabels(wrapper)[0].find('input').setValue(false);
    await categoryLabels(wrapper)[2].find('input').setValue(true);
    await clickButton(wrapper, 'Done');

    expect(dismiss).toHaveBeenCalledWith({ categoryFilters: ['General', 'Ionic', 'Vue'], favoritesOnly: false });
  });

  it('dismisses without General when it is unchecked', async () => {
    const wrapper = await mountFilter();

    await categoryLabels(wrapper)[1].find('input').setValue(false);
    await clickButton(wrapper, 'Done');

    expect(dismiss).toHaveBeenCalledWith({ categoryFilters: ['Community', 'Vue'], favoritesOnly: false });
  });

  it('deselects and selects every category, General included', async () => {
    const wrapper = await mountFilter();

    await clickButton(wrapper, 'Deselect All');
    expect(checkedCategories(wrapper)).toEqual([]);

    await clickButton(wrapper, 'Done');
    expect(dismiss).toHaveBeenLastCalledWith({ categoryFilters: [], favoritesOnly: false });

    await clickButton(wrapper, 'Select All');
    expect(checkedCategories(wrapper)).toEqual(['Community', 'General', 'Ionic', 'Vue']);

    await clickButton(wrapper, 'Done');
    expect(dismiss).toHaveBeenLastCalledWith({
      categoryFilters: ['Community', 'General', 'Ionic', 'Vue'],
      favoritesOnly: false,
    });
  });

  it('shows the Favorites only setting it was opened with', async () => {
    const wrapper = await mountFilter(true);

    expect(favoritesOnlySwitch(wrapper).element.checked).toBe(true);
  });

  it('dismisses with Favorites only when the toggle is turned on', async () => {
    const wrapper = await mountFilter();

    await favoritesOnlySwitch(wrapper).setValue(true);
    await clickButton(wrapper, 'Done');

    expect(dismiss).toHaveBeenCalledWith({ categoryFilters: ['Community', 'General', 'Vue'], favoritesOnly: true });
  });

  it('deselects every category and turns off Favorites only with Reset on Material Design', async () => {
    const wrapper = await mountFilter(true);

    await clickButton(wrapper, 'Reset');

    expect(checkedCategories(wrapper)).toEqual([]);
    expect(favoritesOnlySwitch(wrapper).element.checked).toBe(false);
  });
});
