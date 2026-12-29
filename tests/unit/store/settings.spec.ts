import { Preferences } from '@capacitor/preferences';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Store } from 'vuex';

import { createTestStore } from './createTestStore';

import type { StoreState } from '@/store';

let store: Store<StoreState>;

const saved = async (key: string) => (await Preferences.get({ key })).value;

beforeEach(async () => {
  await Preferences.clear();
  store = createTestStore();
});

describe('appearance', () => {
  it('saves the appearance the user picks', async () => {
    expect(store.getters.appearance).toBe('system');

    await store.dispatch('setAppearance', 'dark');

    expect(store.getters.appearance).toBe('dark');
    expect(await saved('appearance')).toBe('dark');
  });

  it('loads the saved appearance', async () => {
    await Preferences.set({ key: 'appearance', value: 'light' });

    await store.dispatch('loadSettings');

    expect(store.getters.appearance).toBe('light');
  });

  it('uses the System appearance when the saved one is not a choice', async () => {
    await Preferences.set({ key: 'appearance', value: 'true' });

    await store.dispatch('loadSettings');

    expect(store.getters.appearance).toBe('system');
  });

  it('keeps the picked appearance when the saved one loads after it', async () => {
    await Preferences.set({ key: 'appearance', value: 'light' });

    const loading = store.dispatch('loadSettings');
    await store.dispatch('setAppearance', 'dark');
    await loading;

    expect(store.getters.appearance).toBe('dark');
  });
});

describe('time format', () => {
  // Reports the hour cycle the device uses for its locale.
  const mockDeviceHourCycle = (hourCycle: Intl.ResolvedDateTimeFormatOptions['hourCycle']): void => {
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
      hourCycle,
    } as Intl.ResolvedDateTimeFormatOptions);
  };

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('follows the device clock by default', async () => {
    await store.dispatch('loadSettings');
    expect(store.getters.timeFormat).toBe('system');

    mockDeviceHourCycle('h23');
    expect(store.getters.hour24).toBe(true);
  });

  it('uses a 12-hour clock when the device does', async () => {
    mockDeviceHourCycle('h12');

    await store.dispatch('loadSettings');

    expect(store.getters.hour24).toBe(false);
  });

  it('saves the time format the user picks', async () => {
    mockDeviceHourCycle('h12');
    await store.dispatch('loadSettings');

    await store.dispatch('setTimeFormat', '24h');

    expect(store.getters.hour24).toBe(true);
    expect(await saved('time_format')).toBe('24h');
  });

  it('loads the saved time format', async () => {
    await Preferences.set({ key: 'time_format', value: '12h' });
    mockDeviceHourCycle('h23');

    await store.dispatch('loadSettings');

    expect(store.getters.timeFormat).toBe('12h');
    expect(store.getters.hour24).toBe(false);
  });

  it('ignores a value that is not a time format', async () => {
    await store.dispatch('loadSettings');

    await store.dispatch('setTimeFormat', '36h');

    expect(store.getters.timeFormat).toBe('system');
    expect(await saved('time_format')).toBeNull();
  });

  it('uses the System time format when the saved one is not a choice', async () => {
    await Preferences.set({ key: 'time_format', value: '36h' });

    await store.dispatch('loadSettings');

    expect(store.getters.timeFormat).toBe('system');
  });

  it('keeps the picked time format when the saved one loads after it', async () => {
    await Preferences.set({ key: 'time_format', value: '12h' });

    const loading = store.dispatch('loadSettings');
    await store.dispatch('setTimeFormat', '24h');
    await loading;

    expect(store.getters.timeFormat).toBe('24h');
  });
});

describe('conference time zone', () => {
  const deviceTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  beforeEach(() => {
    store.commit('setTimeZone', 'America/Chicago');
  });

  it('uses the conference time zone by default', async () => {
    await store.dispatch('loadSettings');

    expect(store.getters.conferenceTimeZone).toBe(true);
    expect(store.getters.scheduleTimeZone).toBe('America/Chicago');
  });

  it('uses the device time zone and saves the setting when it is turned off', async () => {
    await store.dispatch('loadSettings');

    await store.dispatch('setConferenceTimeZone', false);

    expect(store.getters.scheduleTimeZone).toBe(deviceTimeZone);
    expect(await saved('conference_time_zone')).toBe('false');
  });

  it('loads the saved setting', async () => {
    await Preferences.set({ key: 'conference_time_zone', value: 'false' });

    await store.dispatch('loadSettings');

    expect(store.getters.conferenceTimeZone).toBe(false);
  });

  it('keeps the picked setting when the saved one loads after it', async () => {
    await Preferences.set({ key: 'conference_time_zone', value: 'false' });

    const loading = store.dispatch('loadSettings');
    await store.dispatch('setConferenceTimeZone', true);
    await loading;

    expect(store.getters.conferenceTimeZone).toBe(true);
  });
});
