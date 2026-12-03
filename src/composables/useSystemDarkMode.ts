import type { Ref } from 'vue';
import { onMounted, onUnmounted, readonly, ref } from 'vue';

export const useSystemDarkMode = (): Readonly<Ref<boolean>> => {
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)');
  const systemDarkMode = ref(prefersDark.matches);
  const onChange = (event: MediaQueryListEvent) => {
    systemDarkMode.value = event.matches;
  };

  onMounted(() => prefersDark.addEventListener('change', onChange));
  onUnmounted(() => prefersDark.removeEventListener('change', onChange));

  return readonly(systemDarkMode);
};
