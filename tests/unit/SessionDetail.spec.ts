import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { star, starOutline } from 'ionicons/icons';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import type { Store } from 'vuex';

import { conferenceData, stubFetch } from './fixtures';
import { createTestStore } from './store/createTestStore';

import type { StoreState } from '@/store';
import SessionDetail from '@/views/SessionDetail.vue';

const { route, testStore } = vi.hoisted(() => ({
  route: { path: '/tabs/schedule/session/2', params: { sessionId: '2' } },
  testStore: { current: null as unknown },
}));

vi.mock('vue-router', () => ({ useRoute: () => route }));
vi.mock('@/store', () => ({ useStore: () => testStore.current }));
vi.mock('@ionic/vue', async () => ({
  getMode: () => 'md',
  ...(await import('./ionicStubs')).ionTags(
    'IonPage',
    'IonHeader',
    'IonToolbar',
    'IonButtons',
    'IonButton',
    'IonIcon',
    'IonContent',
    'IonList',
    'IonLabel',
    'IonItem',
    'IonBackButton',
    'IonAvatar',
    'IonChip',
    'IonListHeader',
  ),
}));

let store: Store<StoreState>;

const mountSessionDetail = async () => {
  const wrapper = mount(SessionDetail);
  await flushPromises();
  return wrapper;
};

// The first button in the end slot is the favorite star.
const favoriteButton = (wrapper: Awaited<ReturnType<typeof mountSessionDetail>>) =>
  wrapper.find('ion-buttons[slot="end"] ion-button');

enableAutoUnmount(afterEach);

beforeEach(() => {
  stubFetch();
  route.path = '/tabs/schedule/session/2';
  route.params.sessionId = '2';
  store = createTestStore();
  testStore.current = store;
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('SessionDetail', () => {
  it('loads the sessions and shows the session from the route', async () => {
    const wrapper = await mountSessionDetail();

    expect(wrapper.find('h1').text()).toBe('Getting Started with Ionic');
    expect(wrapper.findAll('.category-chip').map((chip) => chip.text())).toEqual(['Ionic']);
    expect(wrapper.find('.category-chip').attributes('style')).toBe('--category-color: var(--ion-color-ionic);');
    expect(wrapper.find('.session-info').text()).toContain('Wednesday, May 15');
    expect(wrapper.find('.session-info').text()).toContain('9:30 am – 9:45 am');
    expect(wrapper.find('.session-info').text()).toContain('Hall 2');
    expect(wrapper.find('.session-info').text()).toContain('15-minute session');
    expect(wrapper.find('.date-tile-month').text()).toBe('May');
    expect(wrapper.find('.date-tile-day').text()).toBe('15');
  });

  it('shows the event badge instead of a category chip for a general event', async () => {
    const data = structuredClone(conferenceData);
    Object.assign(data.schedule[0].groups[0].sessions[0], { categories: [], eventType: 'Food & Drink' });
    stubFetch(data);
    route.path = '/tabs/schedule/session/1';
    route.params.sessionId = '1';

    const wrapper = await mountSessionDetail();

    expect(wrapper.find('h1').text()).toBe('Breakfast');
    expect(wrapper.find('.event-badge').text()).toBe('Food & Drink');
    expect(wrapper.find('.category-chip').exists()).toBe(false);
  });

  it('finds a session on a later day and shows its day', async () => {
    route.params.sessionId = '6';

    const wrapper = await mountSessionDetail();

    expect(wrapper.find('h1').text()).toBe("Keynote: What's Next for Cross-Platform Development");
    expect(wrapper.find('.session-info').text()).toContain('Thursday, May 16');
    expect(wrapper.find('.session-info').text()).toContain('9:00 am – 10:00 am');
  });

  it('shows the times in the device time zone when the conference time zone is turned off', async () => {
    const resolvedOptions = vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
      timeZone: 'America/New_York',
    } as Intl.ResolvedDateTimeFormatOptions);
    onTestFinished(() => resolvedOptions.mockRestore());
    const wrapper = await mountSessionDetail();

    await store.dispatch('setConferenceTimeZone', false);
    await flushPromises();

    expect(wrapper.find('.session-info').text()).toContain('Wednesday, May 15');
    expect(wrapper.find('.session-info').text()).toContain('10:30 am – 10:45 am');
  });

  it('shows the session whose id is in the route', async () => {
    route.params.sessionId = '3';

    const wrapper = await mountSessionDetail();

    expect(wrapper.find('h1').text()).toBe('Ionic Tooling');
  });

  it('toggles the session as a favorite', async () => {
    const wrapper = await mountSessionDetail();
    expect(favoriteButton(wrapper).find('ion-icon').attributes('icon')).toBe(starOutline);

    await favoriteButton(wrapper).trigger('click');

    expect(store.state.sessions.favoriteSessions).toEqual([2]);
    expect(favoriteButton(wrapper).find('ion-icon').attributes('icon')).toBe(star);

    await favoriteButton(wrapper).trigger('click');

    expect(store.state.sessions.favoriteSessions).toEqual([]);
    expect(favoriteButton(wrapper).find('ion-icon').attributes('icon')).toBe(starOutline);
  });

  it('labels the favorite button with what tapping it does', async () => {
    const wrapper = await mountSessionDetail();
    const label = () => favoriteButton(wrapper).attributes('aria-label');
    expect(label()).toBe('Add favorite');

    await favoriteButton(wrapper).trigger('click');
    expect(label()).toBe('Remove favorite');

    await favoriteButton(wrapper).trigger('click');
    expect(label()).toBe('Add favorite');
  });

  describe('speakers', () => {
    const speakerItems = (wrapper: Awaited<ReturnType<typeof mountSessionDetail>>) =>
      wrapper.findAll('ion-item').filter((item) => item.find('ion-avatar').exists());

    it('lists the session speakers', async () => {
      const wrapper = await mountSessionDetail();

      expect(speakerItems(wrapper).map((item) => item.find('h3').text())).toEqual(['Ted Turtle']);
    });

    it('opens a speaker in the schedule tab when the session was opened from the schedule', async () => {
      const wrapper = await mountSessionDetail();

      expect(speakerItems(wrapper)[0].attributes('router-link')).toMatch(/^\/tabs\/schedule\/speaker\/\d+$/);
    });

    it('opens a speaker in the speakers tab when the session was opened from a speaker', async () => {
      route.path = '/tabs/speakers/session/2';

      const wrapper = await mountSessionDetail();

      expect(speakerItems(wrapper)[0].attributes('router-link')).toMatch(/^\/tabs\/speakers\/speaker\/\d+$/);
    });
  });
});
