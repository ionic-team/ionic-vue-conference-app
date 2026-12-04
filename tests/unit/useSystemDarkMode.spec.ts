import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';

import { useSystemDarkMode } from '@/composables/useSystemDarkMode';

const listeners = new Set<(event: { matches: boolean }) => void>();

const mockSystemDarkMode = (matches: boolean): void => {
  vi.stubGlobal(
    'matchMedia',
    (query: string) =>
      ({
        matches: query === '(prefers-color-scheme: dark)' && matches,
        media: query,
        addEventListener: (_type: string, listener: (event: { matches: boolean }) => void) => listeners.add(listener),
        removeEventListener: (_type: string, listener: (event: { matches: boolean }) => void) =>
          listeners.delete(listener),
      }) as unknown as MediaQueryList,
  );
};

const mountWithSystemDarkMode = () =>
  mount(
    defineComponent({
      setup() {
        const systemDarkMode = useSystemDarkMode();
        return () => h('span', String(systemDarkMode.value));
      },
    }),
  );

afterEach(() => {
  vi.unstubAllGlobals();
  listeners.clear();
});

describe('useSystemDarkMode', () => {
  it('returns the system dark mode setting', () => {
    mockSystemDarkMode(true);

    expect(mountWithSystemDarkMode().text()).toBe('true');
  });

  it('updates when the system setting changes', async () => {
    mockSystemDarkMode(false);
    const wrapper = mountWithSystemDarkMode();

    listeners.forEach((listener) => listener({ matches: true }));
    await nextTick();

    expect(wrapper.text()).toBe('true');
  });

  it('stops listening when unmounted', () => {
    mockSystemDarkMode(false);
    const wrapper = mountWithSystemDarkMode();

    wrapper.unmount();

    expect(listeners.size).toBe(0);
  });
});
