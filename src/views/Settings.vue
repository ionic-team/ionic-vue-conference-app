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

    <!-- iOS: grouped lists with small titles and notes outside each group, as in the Settings app -->
    <ion-content v-if="isIos" color="light">
      <ion-list-header id="appearance-header" class="group-header">Appearance</ion-list-header>
      <ion-list inset>
        <ion-radio-group v-model="appearance" aria-labelledby="appearance-header">
          <ion-item v-for="choice in appearances" :key="choice.value">
            <ion-radio :value="choice.value" justify="space-between">{{ choice.label }}</ion-radio>
          </ion-item>
        </ion-radio-group>
      </ion-list>

      <ion-list-header class="group-header">Schedule</ion-list-header>
      <ion-list inset>
        <ion-item>
          <ion-select v-model="timeFormat" label="Time Format" interface="popover">
            <ion-select-option v-for="choice in timeFormats" :key="choice.value" :value="choice.value">
              {{ choice.label }}
            </ion-select-option>
          </ion-select>
        </ion-item>
        <ion-item>
          <ion-toggle v-model="conferenceTimeZone" justify="space-between">Use Conference Time Zone</ion-toggle>
        </ion-item>
      </ion-list>
      <ion-note class="group-footer">{{ timeZoneNote }}</ion-note>

      <ion-list inset>
        <ion-item button :detail="false" :disabled="favoriteCount === 0" @click="clearFavorites">
          <ion-label color="danger">Clear Favorites</ion-label>
        </ion-item>
      </ion-list>

      <ion-list-header class="group-header">About</ion-list-header>
      <ion-list inset>
        <ion-item>
          <ion-label>Ionic Framework</ion-label>
          <ion-note slot="end">{{ ionicVersion }}</ion-note>
        </ion-item>
        <ion-item :href="sourceCodeUrl" target="_blank" rel="noopener">
          <ion-label>Source Code</ion-label>
        </ion-item>
        <ion-item :href="licenseUrl" target="_blank" rel="noopener">
          <ion-label>License</ion-label>
          <ion-note slot="end">MIT</ion-note>
        </ion-item>
      </ion-list>
    </ion-content>

    <!-- Material Design: categories with colored titles, and rows that show their current value under the title -->
    <ion-content v-else>
      <ion-list lines="none">
        <ion-list-header class="category-header">Appearance</ion-list-header>
        <ion-item button :detail="false" @click="chooseAppearance">
          <ion-label>
            Theme
            <p>{{ appearanceLabel }}</p>
          </ion-label>
        </ion-item>
      </ion-list>

      <ion-list lines="none">
        <ion-list-header class="category-header">Schedule</ion-list-header>
        <ion-item button :detail="false" @click="chooseTimeFormat">
          <ion-label>
            Time format
            <p>{{ timeFormatLabel }}</p>
          </ion-label>
        </ion-item>
        <ion-item>
          <ion-toggle v-model="conferenceTimeZone" justify="space-between" :helper-text="timeZoneNote">
            Use conference time zone
          </ion-toggle>
        </ion-item>
        <ion-item button :detail="false" :disabled="favoriteCount === 0" @click="clearFavorites">
          <ion-label>
            Clear favorites
            <p>{{ favoriteSummary }}</p>
          </ion-label>
        </ion-item>
      </ion-list>

      <ion-list lines="none">
        <ion-list-header class="category-header">About</ion-list-header>
        <ion-item>
          <ion-label>
            Ionic Framework
            <p>{{ ionicVersion }}</p>
          </ion-label>
        </ion-item>
        <ion-item :href="sourceCodeUrl" target="_blank" rel="noopener">
          <ion-label>
            Source code
            <p>github.com/ionic-team/ionic-vue-conference-app</p>
          </ion-label>
        </ion-item>
        <ion-item :href="licenseUrl" target="_blank" rel="noopener">
          <ion-label>
            License
            <p>MIT</p>
          </ion-label>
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
  IonLabel,
  IonNote,
  IonRadioGroup,
  IonRadio,
  IonSelect,
  IonSelectOption,
  IonToggle,
  actionSheetController,
  alertController,
  getMode,
} from '@ionic/vue';
import { version as ionicVersion } from '@ionic/vue/package.json';
import { computed } from 'vue';

import { useStore } from '@/store';
import type { Appearance, TimeFormat } from '@/store/modules/settings';

interface Choice<T> {
  value: T;
  label: string;
}

const store = useStore();

// Each mode follows its platform's settings screens: iOS 17 grouped lists or Material Design preferences.
const isIos = getMode() === 'ios';

const systemLabel = isIos ? 'System' : 'System default';

const sourceCodeUrl = 'https://github.com/ionic-team/ionic-vue-conference-app';
const licenseUrl = `${sourceCodeUrl}/blob/main/LICENSE`;
const timeZoneNote = "Turn off to show times in this device's time zone.";

const labelFor = <T,>(choices: Choice<T>[], value: T): string =>
  choices.find((choice) => choice.value === value)?.label ?? '';

const appearances: Choice<Appearance>[] = [
  { value: 'system', label: systemLabel },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

const appearance = computed({
  get: (): Appearance => store.getters.appearance,
  set: (appearance: Appearance) => store.dispatch('setAppearance', appearance),
});

const appearanceLabel = computed(() => labelFor(appearances, appearance.value));

const timeFormats: Choice<TimeFormat>[] = [
  { value: 'system', label: systemLabel },
  { value: '12h', label: '12-hour' },
  { value: '24h', label: '24-hour' },
];

const timeFormat = computed({
  get: (): TimeFormat => store.getters.timeFormat,
  set: (timeFormat: TimeFormat) => store.dispatch('setTimeFormat', timeFormat),
});

const timeFormatLabel = computed(() => labelFor(timeFormats, timeFormat.value));

const conferenceTimeZone = computed({
  get: (): boolean => store.getters.conferenceTimeZone,
  set: (on: boolean) => store.dispatch('setConferenceTimeZone', on),
});

const favoriteCount = computed(() => store.state.sessions.favoriteSessions.length);

const favoriteSummary = computed(() => {
  const count = favoriteCount.value;
  if (count === 0) {
    return 'No favorite sessions';
  }
  return count === 1 ? '1 favorite session' : `${count} favorite sessions`;
});

// Material Design picks one value from a list in a dialog of radio buttons.
const choose = async <T extends string>(
  header: string,
  choices: Choice<T>[],
  current: T,
  apply: (value: T) => void,
) => {
  const alert = await alertController.create({
    header,
    inputs: choices.map((choice) => ({
      type: 'radio' as const,
      label: choice.label,
      value: choice.value,
      checked: choice.value === current,
    })),
    buttons: [
      { text: 'Cancel', role: 'cancel' },
      { text: 'OK', handler: (value: T) => apply(value) },
    ],
  });
  await alert.present();
};

const chooseAppearance = () =>
  choose('Theme', appearances, appearance.value, (value) => {
    appearance.value = value;
  });

const chooseTimeFormat = () =>
  choose('Time format', timeFormats, timeFormat.value, (value) => {
    timeFormat.value = value;
  });

// iOS confirms a destructive action with an action sheet, Material Design with a dialog.
const clearFavorites = async () => {
  const count = favoriteCount.value;
  const clear = () => store.dispatch('clearFavorites');

  if (isIos) {
    const actionSheet = await actionSheetController.create({
      header: `This removes ${count === 1 ? 'your favorite session' : `all ${count} favorite sessions`}.`,
      buttons: [
        { text: 'Clear Favorites', role: 'destructive', handler: clear },
        { text: 'Cancel', role: 'cancel' },
      ],
    });
    await actionSheet.present();
    return;
  }

  const alert = await alertController.create({
    header: 'Clear favorites?',
    message: count === 1 ? 'Your favorite session will be removed.' : `All ${count} favorite sessions will be removed.`,
    buttons: [
      { text: 'Cancel', role: 'cancel' },
      { text: 'Clear', role: 'destructive', handler: clear },
    ],
  });
  await alert.present();
};
</script>

<style scoped>
/* iOS: small uppercase titles above each group and notes below it, outside the white cards. */
.group-header,
.group-footer {
  color: var(--ion-text-color-step-450, #8c8c8c);
  font-size: 13px;
}

.group-header {
  --color: var(--ion-text-color-step-450, #8c8c8c);

  min-height: 0;
  padding-top: 16px;
  padding-inline-start: 32px;
  font-weight: 400;
  letter-spacing: normal;
  text-transform: uppercase;
}

.group-header + ion-list {
  margin-top: 6px;
}

ion-list:has(+ .group-footer) {
  margin-bottom: 6px;
}

.group-footer {
  display: block;
  padding-inline: 32px;
}

/* Material Design: category titles in the primary color. */
.category-header {
  --color: var(--ion-color-primary);

  font-weight: 500;
}
</style>
