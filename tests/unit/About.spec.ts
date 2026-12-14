import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextTick, reactive } from 'vue';

import About from '@/views/About.vue';

const { store } = vi.hoisted(() => ({
  store: { current: null as unknown },
}));

vi.mock('vuex', () => ({ useStore: () => store.current }));
vi.mock('@/router', () => ({ default: { push: vi.fn() } }));
vi.mock('@ionic/vue', async () => {
  const { ionTags } = await import('./ionicStubs');
  return {
    ...ionTags('IonContent', 'IonHeader', 'IonToolbar', 'IonPage', 'IonButtons', 'IonMenuButton', 'IonButton'),
    ...ionTags('IonIcon', 'IonList', 'IonLabel', 'IonItem', 'IonText', 'IonPopover'),
    ...ionTags('IonDatetime'),
    popoverController: { getTop: vi.fn() },
  };
});

const mountAbout = async (schedule: { date: string }[] = []) => {
  const state = reactive({ sessions: { schedule } });
  store.current = { state };
  const wrapper = mount(About);
  await flushPromises();
  return { wrapper, state };
};

const days = [{ date: '2047-05-15' }, { date: '2047-05-16' }, { date: '2047-05-17' }];

// The Dates row shows the conference days as one range.
const shownDates = (wrapper: Awaited<ReturnType<typeof mountAbout>>['wrapper']) =>
  wrapper
    .findAll('ion-item')
    .find((item) => item.text().startsWith('Dates'))!
    .find('ion-text')
    .text();

enableAutoUnmount(afterEach);

describe('About', () => {
  it('shows the days of the loaded schedule as one range', async () => {
    const { wrapper, state } = await mountAbout();
    expect(shownDates(wrapper)).toBe('');

    state.sessions.schedule = days;
    await nextTick();

    expect(shownDates(wrapper)).toBe('May 15–17, 2047');
  });

  it('describes the conference as three days taking place over its days', async () => {
    const { wrapper } = await mountAbout(days);

    expect(wrapper.find('p').text()).toContain('is a three-day event taking place May 15–17, 2047, featuring talks');
  });

  it('shows the conference days read-only in the Dates calendar', async () => {
    const { wrapper } = await mountAbout(days);
    const calendar = wrapper.find('ion-datetime');

    expect(calendar.attributes()).toMatchObject({ presentation: 'date', multiple: 'true' });
    expect(calendar.attributes('readonly')).toBeDefined();
    expect(calendar.attributes('max')).toBeUndefined();
    expect(calendar.attributes('value')).toBe('2047-05-15,2047-05-16,2047-05-17');
  });

  it('shows the location and links it to the map', async () => {
    const { wrapper } = await mountAbout(days);
    const location = wrapper.findAll('ion-item').find((item) => item.text().startsWith('Location'))!;

    expect(location.find('ion-text').text()).toBe('Madison, WI');
    expect(location.attributes('router-link')).toBe('/tabs/map');
    expect(wrapper.find('ion-select').exists()).toBe(false);
  });

  it('names the Wifi network after the year of the first day', async () => {
    const { wrapper } = await mountAbout(days);

    expect(wrapper.text()).toContain('ica2047');
  });
});
