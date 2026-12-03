<template>
  <ion-app>
    <ion-split-pane content-id="main-content" v-if="!isTutorialPage">
      <Menu />
      <ion-router-outlet id="main-content" />
    </ion-split-pane>
    <ion-router-outlet v-else />
  </ion-app>
</template>

<style src="./theme/variables.css"></style>

<script lang="ts">
import { IonApp, IonSplitPane, IonRouterOutlet } from '@ionic/vue';
import { defineComponent, onMounted, computed, watch } from 'vue';
import { useRoute } from 'vue-router';

import Menu from './components/Menu.vue';

import { useSystemDarkMode } from '@/composables/useSystemDarkMode';
import { useStore } from '@/store';

export default defineComponent({
  name: 'App',
  components: {
    IonApp,
    IonSplitPane,
    IonRouterOutlet,
    Menu,
  },
  setup() {
    const route = useRoute();
    const store = useStore();

    const isTutorialPage = computed(() => {
      return route.name === 'tutorial';
    });

    const systemDarkMode = useSystemDarkMode();
    const dark = computed(() => {
      const appearance = store.getters.appearance;
      return appearance === 'dark' || (appearance === 'system' && systemDarkMode.value);
    });

    watch(dark, (isDark) => document.documentElement.classList.toggle('ion-palette-dark', isDark), {
      immediate: true,
    });

    onMounted(async () => {
      store.dispatch('loadAppearance');
      store.dispatch('loadSessionData');
      store.dispatch('loadSpeakerData');
      await store.dispatch('fetchTracks');
    });

    return {
      isTutorialPage,
    };
  },
});
</script>
