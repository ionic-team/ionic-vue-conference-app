<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-menu-button></ion-menu-button>
        </ion-buttons>
        <ion-title>Settings</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content :color="isIos ? 'light' : undefined">
      <ion-list :inset="isIos">
        <ion-list-header id="appearance-header">Appearance</ion-list-header>
        <ion-radio-group v-model="appearance" aria-labelledby="appearance-header">
          <ion-item v-for="choice in appearances" :key="choice.value">
            <ion-icon slot="start" :icon="choice.icon" aria-hidden="true"></ion-icon>
            <ion-radio :value="choice.value" justify="space-between">{{ choice.label }}</ion-radio>
          </ion-item>
        </ion-radio-group>
      </ion-list>

      <ion-list :inset="isIos">
        <ion-list-header>Schedule</ion-list-header>
        <ion-item>
          <ion-icon slot="start" :icon="timeOutline" aria-hidden="true"></ion-icon>
          <ion-select v-model="timeFormat" label="Time Format">
            <ion-select-option v-for="choice in timeFormats" :key="choice.value" :value="choice.value">
              {{ choice.label }}
            </ion-select-option>
          </ion-select>
        </ion-item>
        <ion-item lines="none">
          <ion-icon slot="start" :icon="globeOutline" aria-hidden="true"></ion-icon>
          <ion-toggle
            v-model="conferenceTimeZone"
            justify="space-between"
            helper-text="Turn off to show times in this device's time zone."
          >
            Use conference time zone
          </ion-toggle>
        </ion-item>
      </ion-list>

      <ion-list :inset="isIos">
        <ion-item button :detail="false" :disabled="favoriteCount === 0" lines="none" @click="clearFavorites">
          <ion-icon slot="start" :icon="trashOutline" color="danger" aria-hidden="true"></ion-icon>
          <ion-label color="danger">Clear Favorites</ion-label>
        </ion-item>
      </ion-list>

      <ion-list :inset="isIos">
        <ion-list-header>About</ion-list-header>
        <ion-item>
          <ion-icon slot="start" :icon="logoIonic" aria-hidden="true"></ion-icon>
          <ion-label>Ionic Framework</ion-label>
          <ion-note slot="end">{{ ionicVersion }}</ion-note>
        </ion-item>
        <ion-item href="https://github.com/ionic-team/ionic-vue-conference-app" target="_blank" rel="noopener">
          <ion-icon slot="start" :icon="logoGithub" aria-hidden="true"></ion-icon>
          <ion-label>Source Code</ion-label>
        </ion-item>
        <ion-item
          href="https://github.com/ionic-team/ionic-vue-conference-app/blob/main/LICENSE"
          target="_blank"
          rel="noopener"
          lines="none"
        >
          <ion-icon slot="start" :icon="documentTextOutline" aria-hidden="true"></ion-icon>
          <ion-label>License</ion-label>
          <ion-note slot="end">MIT</ion-note>
        </ion-item>
      </ion-list>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import {
  IonPage,
  IonHeader,
  IonToolbar,
  IonButtons,
  IonMenuButton,
  IonTitle,
  IonContent,
  IonList,
  IonListHeader,
  IonItem,
  IonIcon,
  IonLabel,
  IonNote,
  IonRadioGroup,
  IonRadio,
  IonSelect,
  IonSelectOption,
  IonToggle,
  alertController,
  getMode,
} from '@ionic/vue';
import { version as ionicVersion } from '@ionic/vue/package.json';
import {
  contrastOutline,
  documentTextOutline,
  globeOutline,
  logoGithub,
  logoIonic,
  moonOutline,
  sunnyOutline,
  timeOutline,
  trashOutline,
} from 'ionicons/icons';
import { computed } from 'vue';

import { useStore } from '@/store';
import type { Appearance, TimeFormat } from '@/store/modules/settings';

const store = useStore();

// iOS groups settings in inset lists on a gray background, like the Settings app.
const isIos = getMode() === 'ios';

const appearances: { value: Appearance; label: string; icon: string }[] = [
  { value: 'system', label: 'System', icon: contrastOutline },
  { value: 'light', label: 'Light', icon: sunnyOutline },
  { value: 'dark', label: 'Dark', icon: moonOutline },
];

const appearance = computed({
  get: (): Appearance => store.getters.appearance,
  set: (appearance: Appearance) => store.dispatch('setAppearance', appearance),
});

const timeFormats: { value: TimeFormat; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: '12h', label: '12-hour' },
  { value: '24h', label: '24-hour' },
];

const timeFormat = computed({
  get: (): TimeFormat => store.getters.timeFormat,
  set: (timeFormat: TimeFormat) => store.dispatch('setTimeFormat', timeFormat),
});

const conferenceTimeZone = computed({
  get: (): boolean => store.getters.conferenceTimeZone,
  set: (on: boolean) => store.dispatch('setConferenceTimeZone', on),
});

const favoriteCount = computed(() => store.state.sessions.favoriteSessions.length);

const clearFavorites = async () => {
  const count = favoriteCount.value;
  const alert = await alertController.create({
    header: 'Clear Favorites',
    message: `Remove ${count === 1 ? 'your favorite session' : `all ${count} favorite sessions`}?`,
    buttons: [
      { text: 'Cancel', role: 'cancel' },
      { text: 'Clear', role: 'destructive', handler: () => store.dispatch('clearFavorites') },
    ],
  });
  await alert.present();
};
</script>
