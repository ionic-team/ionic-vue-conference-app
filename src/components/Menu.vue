<template>
  <ion-menu content-id="main-content">
    <ion-content>
      <!-- A column that keeps Sign Out at the bottom of the drawer and still scrolls on short screens -->
      <div class="menu-layout">
        <!-- The conference, like the cover of the event program -->
        <div class="menu-brand">
          <img class="menu-logo" src="/assets/img/ionic-logo-white.svg" alt="" />
          <h2>Ionic Conference</h2>
          <p>{{ conferenceDates }} &middot; Madison, WI</p>
        </div>

        <!-- Who is using the app, on a card that sits over the bottom of the conference cover -->
        <ion-card class="menu-account">
          <!-- Like the profile row in a settings app, tapping who is logged in opens their account -->
          <ion-menu-toggle v-if="loggedIn && username" :auto-hide="false" :key="'/account|' + currentPath">
            <ion-item
              class="menu-profile menu-user"
              lines="none"
              router-direction="root"
              router-link="/account"
              :detail="true"
            >
              <ion-avatar slot="start">
                <img :src="picture" alt="" />
              </ion-avatar>
              <ion-label>
                <h2>{{ username }}</h2>
                <p>View account</p>
              </ion-label>
            </ion-item>
          </ion-menu-toggle>
          <!-- The same row as when logged in, so signing in starts where the account will be -->
          <ion-menu-toggle v-else :auto-hide="false" :key="'/signin|' + currentPath">
            <ion-item
              class="menu-profile menu-guest"
              lines="none"
              router-direction="root"
              router-link="/signin"
              :detail="true"
            >
              <ion-avatar slot="start" aria-hidden="true">
                <ion-icon :icon="personOutline"></ion-icon>
              </ion-avatar>
              <ion-label>
                <h2>Sign In</h2>
                <p>Save your favorites</p>
              </ion-label>
            </ion-item>
          </ion-menu-toggle>
        </ion-card>

        <!-- The tab pages, which the pages outside the tabs also need to get back to them -->
        <ion-list lines="none">
          <ion-list-header>Conference</ion-list-header>
          <ion-menu-toggle :auto-hide="false" v-for="p in appPages" :key="p.url + '|' + currentPath">
            <ion-item
              :detail="false"
              router-direction="root"
              :router-link="p.url"
              :class="{ selected: isSelected(p.url) }"
            >
              <ion-icon slot="start" :icon="p.icon" aria-hidden="true"></ion-icon>
              <ion-label>{{ p.title }}</ion-label>
            </ion-item>
          </ion-menu-toggle>
        </ion-list>

        <ion-list lines="none">
          <ion-list-header>App</ion-list-header>
          <ion-menu-toggle :auto-hide="false" :key="'/settings|' + currentPath">
            <ion-item
              :detail="false"
              router-direction="root"
              router-link="/settings"
              :class="{ selected: isSelected('/settings') }"
            >
              <ion-icon slot="start" :icon="settingsOutline" aria-hidden="true"></ion-icon>
              <ion-label>Settings</ion-label>
            </ion-item>
          </ion-menu-toggle>
          <ion-menu-toggle :auto-hide="false" :key="'/support|' + currentPath">
            <ion-item
              :detail="false"
              router-direction="root"
              router-link="/support"
              :class="{ selected: isSelected('/support') }"
            >
              <ion-icon slot="start" :icon="helpCircleOutline" aria-hidden="true"></ion-icon>
              <ion-label>Support</ion-label>
            </ion-item>
          </ion-menu-toggle>
          <ion-menu-toggle :auto-hide="false">
            <ion-item button :detail="false" @click="openTutorial()">
              <ion-icon slot="start" :icon="schoolOutline" aria-hidden="true"></ion-icon>
              <ion-label>Show Tutorial</ion-label>
            </ion-item>
          </ion-menu-toggle>
        </ion-list>

        <!-- Logging out is kept apart from the pages so it is not tapped by mistake -->
        <ion-list v-if="loggedIn" class="menu-footer" lines="none">
          <ion-menu-toggle :auto-hide="false">
            <ion-item class="menu-logout" button :detail="false" @click="logout()">
              <ion-icon slot="start" :icon="logOutOutline" aria-hidden="true"></ion-icon>
              <ion-label>Sign Out</ion-label>
            </ion-item>
          </ion-menu-toggle>
        </ion-list>
      </div>
    </ion-content>
  </ion-menu>
</template>

<script setup lang="ts">
import { Preferences } from '@capacitor/preferences';
import {
  menuController,
  IonAvatar,
  IonCard,
  IonContent,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonMenu,
  IonMenuToggle,
} from '@ionic/vue';
import {
  calendarOutline,
  helpCircleOutline,
  informationCircleOutline,
  logOutOutline,
  mapOutline,
  peopleOutline,
  personOutline,
  schoolOutline,
  settingsOutline,
} from 'ionicons/icons';
import { computed } from 'vue';

import router from '@/router';
import { useStore } from '@/store';
import { avatarUrl } from '@/util/avatar';
import { formatDayRange } from '@/util/scheduleTime';

const appPages = [
  { title: 'Schedule', url: '/tabs/schedule', icon: calendarOutline },
  { title: 'Speakers', url: '/tabs/speakers', icon: peopleOutline },
  { title: 'Map', url: '/tabs/map', icon: mapOutline },
  { title: 'About', url: '/tabs/about', icon: informationCircleOutline },
];

const store = useStore();
const loggedIn = computed(() => store.state.user.isAuthenticated);
const username = computed(() => store.state.user.userName);
const picture = computed(() => avatarUrl(username.value ?? '', store.state.user.pictureLocation));

// The first and last conference days, for example "May 15–17, 2047"
const conferenceDates = computed(() => {
  const days: string[] = (store.state.sessions.schedule ?? []).map((day: { date: string }) => day.date);
  return days.length ? formatDayRange(days[0], days[days.length - 1]) : '';
});

const currentPath = computed(() => router.currentRoute.value.path);
const isSelected = (path: string) => currentPath.value.startsWith(path);

const openTutorial = async () => {
  const { value } = await Preferences.get({ key: 'ion_did_tutorial' });
  await Preferences.set({ key: 'ion_did_tutorial', value: 'false' });

  // The Support page can ask to stay, so keep the menu and put the tutorial state back if the tutorial does not open.
  if (!(await router.push('/tutorial'))) {
    await menuController.enable(false);
  } else if (value === null) {
    await Preferences.remove({ key: 'ion_did_tutorial' });
  } else {
    await Preferences.set({ key: 'ion_did_tutorial', value });
  }
};

const logout = async () => {
  await store.dispatch('logOut');
  await router.push('/tabs/schedule');
};
</script>

<style scoped>
ion-menu {
  /* The colors the drawer uses, so light and dark mode only differ in the step colors */
  --menu-text-color: var(--ion-text-color-step-150, #262626);
  --menu-muted-color: var(--ion-text-color-step-450, #737373);
  --menu-divider-color: rgb(var(--ion-text-color-rgb, 0, 0, 0), 0.08);
}

/* The drawer grows with the screen but always leaves some of the page showing to tap to close it */
ion-menu:not(.menu-pane-visible) {
  --width: calc(100% - 56px);
  --min-width: 264px;
  --max-width: 320px;
}

ion-menu ion-content {
  --background: var(--ion-item-background, var(--ion-background-color, #ffffff));
}

/* A column that fills the drawer, so Sign Out can sit at the bottom and the rest stays at the top */
.menu-layout {
  display: flex;

  flex-direction: column;

  min-height: 100%;

  padding-bottom: calc(var(--ion-safe-area-bottom, 0px) + 8px);
}

/* The conference at the top of the menu, in the app color like the cover of an event program */
.menu-brand {
  padding: calc(var(--ion-safe-area-top, 0px) + 20px) 20px 40px;

  background: linear-gradient(135deg, var(--ion-color-primary), var(--ion-color-primary-shade));
  color: var(--ion-color-primary-contrast);
}

/* A full blue band glares against a dark menu, so dark mode tints it instead */
.ion-palette-dark .menu-brand {
  background: linear-gradient(135deg, rgb(var(--ion-color-primary-rgb), 0.32), rgb(var(--ion-color-primary-rgb), 0.12));
  color: var(--ion-text-color, #ffffff);
}

/* The Ionic logo, in white in both light and dark mode */
.menu-logo {
  display: block;

  width: 48px;
  height: 48px;

  margin: 0 0 16px;
}

.menu-brand h2 {
  margin: 0;

  font-size: 24px;
  font-weight: 700;

  letter-spacing: -0.01em;
}

.menu-brand p {
  margin: 6px 0 0;

  font-size: 14px;

  opacity: 0.8;
}

/* The account card overlaps the bottom of the cover, so who is using the app reads as part of the header */
ion-menu .menu-account {
  position: relative;

  margin: -28px 12px 4px;

  border-radius: 12px;

  box-shadow:
    0 1px 2px rgb(0, 0, 0, 6%),
    0 4px 12px rgb(0, 0, 0, 6%);
}

/* Who is signed in, or the way to sign in, as two states of the same row */
ion-menu .menu-profile {
  --background: transparent;
  --padding-start: 12px;
  --inner-padding-end: 10px;
  --min-height: 64px;
  --detail-icon-color: var(--menu-muted-color);
  --detail-icon-opacity: 0.6;
  --detail-icon-font-size: 16px;
}

ion-menu .menu-profile ion-avatar {
  width: 40px;
  height: 40px;

  margin-inline-end: 12px;
}

/* The text runs up to the chevron, so it has as much room as the card allows */
ion-menu .menu-profile ion-label {
  margin-inline-end: 0;
}

ion-menu .menu-profile::part(detail-icon) {
  margin-inline-start: 4px;
}

ion-menu .menu-profile h2 {
  color: var(--menu-text-color);

  font-size: 16px;
  font-weight: 500;
}

ion-menu .menu-profile p {
  color: var(--menu-muted-color);

  font-size: 13px;
}

/* Nobody is signed in yet, so a person outline stands in for the picture */
ion-menu .menu-guest ion-avatar {
  display: flex;

  align-items: center;
  justify-content: center;

  background: rgb(var(--ion-color-primary-rgb), 0.12);
  color: var(--ion-color-primary);

  font-size: 20px;
}

/* The page groups, with a line between them. Material Design keeps its own, roomier list padding. */
ion-menu.ios ion-list {
  padding: 4px 0;
}

ion-menu ion-list + ion-list {
  border-top: 1px solid var(--menu-divider-color);
}

ion-menu ion-list-header {
  min-height: 0;

  padding: 10px 20px 4px;

  color: var(--menu-muted-color);

  font-size: 12px;
  font-weight: 600;

  letter-spacing: 0.06em;

  text-transform: uppercase;
}

/* Every row has the same height, padding, icon size and text, with a blue outline icon */
ion-menu ion-list ion-item {
  --padding-start: 12px;
  --inner-padding-end: 12px;
  --min-height: 44px;
  --border-radius: 10px;
  --color: var(--menu-text-color);
  --transition: none;

  margin: 1px 8px;

  font-size: 15px;
  font-weight: 500;
}

ion-menu.md ion-list ion-item {
  --min-height: 48px;
}

ion-menu ion-list ion-item ion-icon {
  margin-inline-end: 14px;

  color: var(--ion-color-primary);

  font-size: 20px;
}

/* The current page gets a light blue row, not a solid one, so it stands out without weighing down the menu */
ion-menu ion-list ion-item.selected {
  --background: rgb(var(--ion-color-primary-rgb), 0.12);

  font-weight: 600;
}

/* Logging out is pushed to the bottom, apart from the pages */
ion-menu .menu-footer {
  margin-top: auto;
}

/* Like other destructive actions, logging out is red */
ion-menu ion-list .menu-logout,
ion-menu ion-list .menu-logout ion-icon {
  --color: var(--ion-color-danger);

  color: var(--ion-color-danger);
}
</style>
