<template>
  <ion-menu content-id="main-content">
    <ion-content>
      <ion-list lines="none">
        <ion-list-header> Conference </ion-list-header>
        <ion-menu-toggle :auto-hide="false" v-for="p in appPages" :key="p.title + '|' + currentPath">
          <ion-item
            button
            :detail="false"
            router-direction="root"
            :router-link="p.url"
            :class="{ selected: isSelected(p.url) }"
          >
            <ion-icon slot="start" :icon="p.icon"></ion-icon>
            <ion-label>
              {{ p.title }}
            </ion-label>
          </ion-item>
        </ion-menu-toggle>
      </ion-list>
      <ion-list lines="none">
        <ion-list-header> Account </ion-list-header>
        <template v-if="loggedIn">
          <ion-menu-toggle :auto-hide="false" :key="'/account|' + currentPath">
            <ion-item
              button
              :detail="false"
              router-direction="root"
              router-link="/account"
              :class="{ selected: isSelected('/account') }"
            >
              <ion-icon slot="start" :icon="ionIcons.person"></ion-icon>
              <ion-label> Account </ion-label>
            </ion-item>
          </ion-menu-toggle>
          <ion-menu-toggle :auto-hide="false" :key="'/support|' + currentPath">
            <ion-item
              button
              :detail="false"
              router-direction="root"
              router-link="/support"
              :class="{ selected: isSelected('/support') }"
            >
              <ion-icon slot="start" :icon="ionIcons.help"></ion-icon>
              <ion-label> Support </ion-label>
            </ion-item>
          </ion-menu-toggle>
          <ion-menu-toggle :auto-hide="false">
            <ion-item button :detail="false" @click="logout()">
              <ion-icon slot="start" :icon="ionIcons.logOut"></ion-icon>
              <ion-label> Logout </ion-label>
            </ion-item>
          </ion-menu-toggle>
        </template>
        <template v-else>
          <ion-menu-toggle :auto-hide="false" :key="'/login|' + currentPath">
            <ion-item
              button
              :detail="false"
              router-direction="root"
              router-link="/login"
              :class="{ selected: isSelected('/login') }"
            >
              <ion-icon slot="start" :icon="ionIcons.logIn"></ion-icon>
              <ion-label> Login </ion-label>
            </ion-item>
          </ion-menu-toggle>
          <ion-menu-toggle :auto-hide="false" :key="'/support|' + currentPath">
            <ion-item
              button
              :detail="false"
              router-direction="root"
              router-link="/support"
              :class="{ selected: isSelected('/support') }"
            >
              <ion-icon slot="start" :icon="ionIcons.help"></ion-icon>
              <ion-label> Support </ion-label>
            </ion-item>
          </ion-menu-toggle>
          <ion-menu-toggle :auto-hide="false" :key="'/signup|' + currentPath">
            <ion-item
              button
              :detail="false"
              router-direction="root"
              router-link="/signup"
              :class="{ selected: isSelected('/signup') }"
            >
              <ion-icon slot="start" :icon="ionIcons.personAdd"></ion-icon>
              <ion-label> Signup </ion-label>
            </ion-item>
          </ion-menu-toggle>
        </template>
      </ion-list>
      <ion-list class="appearance-list" lines="none">
        <ion-list-header id="appearance-header"> Appearance </ion-list-header>
        <ion-radio-group v-model="appearance" aria-labelledby="appearance-header">
          <ion-item v-for="choice in appearances" :key="choice.value">
            <ion-icon slot="start" :icon="choice.icon"></ion-icon>
            <ion-radio :value="choice.value" justify="space-between" mode="ios">{{ choice.label }}</ion-radio>
          </ion-item>
        </ion-radio-group>
      </ion-list>
      <ion-list lines="none">
        <ion-list-header> Tutorial </ion-list-header>
        <ion-menu-toggle :auto-hide="false">
          <ion-item button :detail="false" @click="openTutorial()">
            <ion-icon slot="start" :icon="ionIcons.hammer"></ion-icon>
            <ion-label>Show Tutorial</ion-label>
          </ion-item>
        </ion-menu-toggle>
      </ion-list>
    </ion-content>
  </ion-menu>
</template>

<script lang="ts">
import { Preferences } from '@capacitor/preferences';
import {
  menuController,
  IonContent,
  IonMenuButton,
  IonButtons,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonMenu,
  IonMenuToggle,
  IonTitle,
  IonToolbar,
  IonRadio,
  IonRadioGroup,
} from '@ionic/vue';
import * as ionIcons from 'ionicons/icons';
import { calendarOutline, peopleOutline, mapOutline, informationCircleOutline } from 'ionicons/icons';
import { computed, defineComponent } from 'vue';

import router from '@/router';
import { useStore } from '@/store';
import type { Appearance } from '@/store/modules/appearance';

export default defineComponent({
  name: 'Menu',
  components: {
    IonHeader,
    IonContent,
    IonMenuButton,
    IonButtons,
    IonIcon,
    IonItem,
    IonLabel,
    IonList,
    IonListHeader,
    IonMenu,
    IonMenuToggle,
    IonTitle,
    IonToolbar,
    IonRadio,
    IonRadioGroup,
  },
  setup() {
    const store = useStore();
    const loggedIn = computed(() => store.state.user.isAuthenticated);

    const currentPath = computed(() => router.currentRoute.value.path);
    const isSelected = (path: string) => {
      return currentPath.value.startsWith(path);
    };

    const appearances: { value: Appearance; label: string; icon: string }[] = [
      { value: 'system', label: 'System', icon: ionIcons.contrastOutline },
      { value: 'light', label: 'Light', icon: ionIcons.sunnyOutline },
      { value: 'dark', label: 'Dark', icon: ionIcons.moonOutline },
    ];
    const appearance = computed({
      get: () => store.getters.appearance,
      set: (appearance: Appearance) => store.dispatch('setAppearance', appearance),
    });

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

    return {
      appearances,
      appearance,
      openTutorial,
      logout,
      loggedIn,
      isSelected,
      currentPath,
    };
  },
  data() {
    return {
      ionIcons,
      calendarOutline,
      peopleOutline,
      mapOutline,
      informationCircleOutline,
      appPages: [
        {
          title: 'Schedule',
          url: '/tabs/schedule',
          name: 'tabs.schedule',
          icon: calendarOutline,
        },
        {
          title: 'Speakers',
          url: '/tabs/speakers',
          icon: peopleOutline,
        },
        {
          title: 'Map',
          url: '/tabs/map',
          icon: mapOutline,
        },
        {
          title: 'About',
          url: '/tabs/about',
          icon: informationCircleOutline,
        },
      ],
    };
  },
});
</script>

<style scoped>
ion-menu ion-content {
  --padding-top: 20px;
  --padding-bottom: 20px;
  --background: var(--ion-item-background, var(--ion-background-color, #fff));
}

/* Remove background transitions for switching themes */
ion-menu ion-item {
  --transition: none;
}

ion-item.selected {
  --color: var(--ion-color-primary);
}

/*
 * Material Design Menu
*/
ion-menu.md ion-list {
  padding: 20px 0;
}

ion-menu.md ion-list-header {
  padding-left: 18px;
  padding-right: 18px;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  font-size: min(0.875rem, 32px);
  font-weight: 450;
}

ion-menu.md ion-item {
  --padding-start: 18px;
  margin-right: 10px;
  border-radius: 0 50px 50px 0;
  font-weight: 500;
}

ion-menu.md ion-item.selected {
  --background: rgba(var(--ion-color-primary-rgb), 0.14);
}

ion-menu.md ion-item.selected ion-icon {
  color: var(--ion-color-primary);
}

ion-menu.md ion-list-header,
ion-menu.md ion-item ion-icon {
  color: var(--ion-text-color-step-350, #5f6368);
}

ion-menu.md ion-list:not(:last-of-type) {
  border-bottom: 1px solid var(--ion-background-color-step-150, #d7d8da);
}

/*
 * iOS Menu
*/
ion-menu.ios ion-list-header {
  padding-left: 16px;
  padding-right: 16px;
  margin-bottom: 8px;
  font-size: clamp(22px, 1.375rem, 40px);
}

ion-menu.ios ion-list {
  padding: 20px 0 0;
}

ion-menu.ios ion-item {
  --padding-start: 16px;
  --min-height: 50px;
}

ion-menu.ios ion-item ion-icon {
  font-size: 24px;
  color: #73849a;
}

ion-menu.ios ion-item.selected ion-icon {
  color: var(--ion-color-primary);
}

ion-menu.md ion-list.appearance-list ion-list-header {
  min-height: 40px;
}

ion-menu.md ion-list.appearance-list ion-item {
  --min-height: 43px;
}

ion-menu.md ion-list.appearance-list ion-item ion-icon {
  margin-top: 0;
  margin-bottom: 0;
}

ion-menu.ios ion-list.appearance-list ion-list-header {
  margin-bottom: 4px;
}

ion-menu.ios ion-list.appearance-list ion-item {
  --min-height: 44px;
}
</style>
