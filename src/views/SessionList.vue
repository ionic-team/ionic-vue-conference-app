<template>
  <ion-page ref="page">
    <ion-header :translucent="true">
      <ion-toolbar>
        <ion-buttons v-if="!showSearchbar" slot="start">
          <ion-menu-button></ion-menu-button>
        </ion-buttons>

        <ion-title v-if="!showSearchbar">Schedule</ion-title>

        <ion-searchbar
          v-if="showSearchbar"
          show-cancel-button="always"
          v-model="queryText"
          @ionInput="updateSearchTerm"
          @ionCancel="cancelSearch"
          placeholder="Search"
        ></ion-searchbar>

        <ion-buttons slot="end">
          <ion-button v-if="!isIos && !showSearchbar" aria-label="Search" @click="showSearchbar = true">
            <ion-icon slot="icon-only" :icon="search"></ion-icon>
          </ion-button>
          <ion-button v-if="!showSearchbar" aria-label="Filter" @click="presentFilter">
            <span v-if="isIos">Filter</span>
            <span v-else>
              <ion-icon slot="icon-only" :icon="options"></ion-icon>
            </span>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
      <ion-toolbar v-if="!isIos">
        <schedule-day-segment :days="days" :value="shownDay" @select="selectDay"></schedule-day-segment>
      </ion-toolbar>
    </ion-header>

    <ion-content ref="content" :fullscreen="true">
      <ion-header collapse="condense">
        <ion-toolbar>
          <ion-title size="large">Schedule</ion-title>
        </ion-toolbar>
        <ion-toolbar>
          <ion-searchbar v-model="queryText" @ionInput="updateSearchTerm" placeholder="Search"></ion-searchbar>
        </ion-toolbar>
        <ion-toolbar v-if="isIos">
          <schedule-day-segment :days="days" :value="shownDay" @select="selectDay"></schedule-day-segment>
        </ion-toolbar>
      </ion-header>

      <button v-if="isIos && filterSummary" class="filtered-by" aria-haspopup="dialog" @click="presentFilter">
        Filtered by: <span class="filtered-by-value">{{ filterSummary }}</span>
      </button>
      <div v-if="!isIos" class="filter-chips">
        <button
          :class="['filter-chip', 'ion-activatable', { 'filter-chip-selected': favoritesOnly }]"
          :aria-pressed="favoritesOnly"
          @click="favoritesOnly = !favoritesOnly"
        >
          <ion-icon v-if="favoritesOnly" :icon="checkmark" aria-hidden="true"></ion-icon>
          Favorites
          <ion-ripple-effect></ion-ripple-effect>
        </button>
        <button
          :class="['filter-chip', 'ion-activatable', { 'filter-chip-selected': tracksFiltered }]"
          aria-haspopup="dialog"
          @click="presentFilter"
        >
          <ion-icon v-if="tracksFiltered" :icon="checkmark" aria-hidden="true"></ion-icon>
          {{ tracksFiltered ? trackSummary : 'Tracks' }}
          <ion-icon :icon="caretDown" aria-hidden="true"></ion-icon>
          <ion-ripple-effect></ion-ripple-effect>
        </button>
      </div>

      <ion-list v-show="allGroupedComputed?.length > 0">
        <ion-item-group v-for="group in allGroupedComputed" :key="group.id" :hidden="group.hide">
          <ion-item-divider sticky>
            <ion-label>{{ formatTime(group.startTime, timeZone, hour24) }}</ion-label>
          </ion-item-divider>

          <ion-item-sliding
            v-for="session in group.sessions"
            :key="session.id"
            :data-track="session.tracks[0].toLowerCase()"
            :hidden="session.hide"
            ref="slidingItem"
          >
            <ion-item :router-link="'/tabs/schedule/session/' + session.id">
              <ion-label>
                <h3>{{ session.name }}</h3>
                <p>
                  {{ formatTime(session.timeStart, timeZone, hour24) }} &mdash;
                  {{ formatTime(session.timeEnd, timeZone, hour24) }}: {{ session.location }}
                </p>
              </ion-label>
              <ion-icon
                v-if="favoriteSessions.includes(session.id)"
                slot="end"
                class="favorite-indicator"
                :icon="star"
                color="warning"
                aria-label="Favorite"
              ></ion-icon>
            </ion-item>
            <ion-item-options>
              <ion-item-option
                v-if="favoritesOnly"
                color="danger"
                @click="removeFavorite($event, session, 'Remove Favorite')"
              >
                Remove
              </ion-item-option>
              <ion-item-option v-else color="favorite" @click="addFavorite($event, session)">
                Favorite
              </ion-item-option>
            </ion-item-options>
          </ion-item-sliding>
        </ion-item-group>
      </ion-list>

      <ion-list-header v-show="allGroupedComputed?.length === 0"> No Sessions Found </ion-list-header>

      <ion-fab slot="fixed" vertical="bottom" horizontal="end">
        <ion-fab-button aria-label="Share">
          <ion-icon :icon="shareSocial"></ion-icon>
        </ion-fab-button>
        <ion-fab-list side="top">
          <ion-fab-button color="vimeo" aria-label="Vimeo" @click="openSocial('Vimeo')">
            <ion-icon :icon="logoVimeo"></ion-icon>
          </ion-fab-button>
          <ion-fab-button color="instagram" aria-label="Instagram" @click="openSocial('Instagram')">
            <ion-icon :icon="logoInstagram"></ion-icon>
          </ion-fab-button>
          <ion-fab-button color="twitter" aria-label="Twitter" @click="openSocial('Twitter')">
            <ion-icon :icon="logoTwitter"></ion-icon>
          </ion-fab-button>
          <ion-fab-button color="facebook" aria-label="Facebook" @click="openSocial('Facebook')">
            <ion-icon :icon="logoFacebook"></ion-icon>
          </ion-fab-button>
        </ion-fab-list>
      </ion-fab>
    </ion-content>
  </ion-page>
</template>

<style scoped>
ion-fab-button {
  --background: var(--ion-background-color-step-150, #ffffff);
  --background-hover: var(--ion-background-color-step-200, #f2f2f2);
  --background-focused: var(--ion-background-color-step-250, #d9d9d9);
  --color: var(--ion-color-primary);
}

/*
 * Material Design uses the ripple for activated
 * so only style the iOS activated background
 */
.ios ion-fab-button {
  --background-activated: var(--ion-background-color-step-250, #d9d9d9);
}

.filtered-by {
  display: block;
  width: 100%;
  padding: 4px 16px 8px;
  border: 0;
  background: none;
  color: var(--ion-text-color-step-400, #666666);
  font-family: inherit;
  font-size: 13px;
  text-align: center;
  cursor: pointer;
}

.filtered-by-value {
  color: var(--ion-color-primary);
}

.filter-chips {
  display: flex;
  gap: 8px;
  padding: 16px 16px 8px;
}

.filter-chip {
  display: inline-flex;
  position: relative;
  align-items: center;
  gap: 4px;
  height: 32px;
  padding: 0 12px;
  overflow: hidden;
  border: 0;
  border-radius: 16px;
  background: rgba(var(--ion-text-color-rgb, 0, 0, 0), 0.12);
  color: rgba(var(--ion-text-color-rgb, 0, 0, 0), 0.87);
  font-family: inherit;
  font-size: 14px;
  cursor: pointer;
}

.filter-chip ion-icon {
  font-size: 18px;
}

.filter-chip-selected {
  padding-inline-start: 8px;
  background: rgba(var(--ion-color-primary-rgb), 0.12);
  color: var(--ion-color-primary);
}

.favorite-indicator {
  font-size: 16px;
}

ion-item-sliding[data-track='ionic'] ion-label {
  padding-left: 10px;
  border-left: 2px solid var(--ion-color-ionic);
}

ion-item-sliding[data-track='vue'] ion-label {
  padding-left: 10px;
  border-left: 2px solid var(--ion-color-vue);
}

ion-item-sliding[data-track='communication'] ion-label {
  padding-left: 10px;
  border-left: 2px solid var(--ion-color-communication);
}

ion-item-sliding[data-track='tooling'] ion-label {
  padding-left: 10px;
  border-left: 2px solid var(--ion-color-tooling);
}

ion-item-sliding[data-track='services'] ion-label {
  padding-left: 10px;
  border-left: 2px solid var(--ion-color-services);
}

ion-item-sliding[data-track='design'] ion-label {
  padding-left: 10px;
  border-left: 2px solid var(--ion-color-design);
}

ion-item-sliding[data-track='workshop'] ion-label {
  padding-left: 10px;
  border-left: 2px solid var(--ion-color-workshop);
}

ion-item-sliding[data-track='food'] ion-label {
  padding-left: 10px;
  border-left: 2px solid var(--ion-color-food);
}

ion-item-sliding[data-track='documentation'] ion-label {
  padding-left: 10px;
  border-left: 2px solid var(--ion-color-documentation);
}

ion-item-sliding[data-track='navigation'] ion-label {
  padding-left: 10px;
  border-left: 2px solid var(--ion-color-navigation);
}
</style>

<script setup lang="ts">
import {
  IonPage,
  IonHeader,
  IonTitle,
  IonToolbar,
  IonButtons,
  IonRippleEffect,
  IonMenuButton,
  IonButton,
  IonIcon,
  IonSearchbar,
  IonContent,
  IonList,
  IonItemGroup,
  IonItemDivider,
  IonLabel,
  IonItemSliding,
  IonItem,
  IonItemOptions,
  IonItemOption,
  IonListHeader,
  IonFab,
  IonFabButton,
  IonFabList,
  alertController,
  modalController,
  loadingController,
  menuController,
  getMode,
} from '@ionic/vue';
import {
  caretDown,
  checkmark,
  shareSocial,
  logoVimeo,
  logoInstagram,
  logoTwitter,
  logoFacebook,
  options,
  search,
  star,
} from 'ionicons/icons';
import { ref, onMounted, watch, computed } from 'vue';
import { useStore } from 'vuex';

import SessionListFilter from './SessionListFilter.vue';

import type { ScheduleDayTab } from '@/components/ScheduleDaySegment.vue';
import ScheduleDaySegment from '@/components/ScheduleDaySegment.vue';
import type { ScheduleFilter, Session } from '@/store/modules/sessions';
import { formatDayLong, formatDayShort, formatTime } from '@/util/scheduleTime';

type GroupedSession = {
  id: string;
  startTime: string;
  sessions: Session[];
  hide?: boolean;
};

const showSearchbar = ref(false);
const isIos = computed(() => {
  return getMode() === 'ios';
});

const store = useStore();
const favoritesOnly = ref(false);
const favoriteSessions = computed<number[]>(() => store.state.sessions.favoriteSessions);
const allTrackNames = computed<string[]>(() =>
  store.getters.allTracksFilter.map((track: { name: string }) => track.name),
);
const shownTrackNames = computed(() =>
  allTrackNames.value.filter((name) => store.state.sessions.trackFilters.includes(name)),
);
const tracksFiltered = computed(() => shownTrackNames.value.length < allTrackNames.value.length);
const trackSummary = computed(() =>
  shownTrackNames.value.length === 1
    ? shownTrackNames.value[0]
    : `${shownTrackNames.value.length} of ${allTrackNames.value.length} Tracks`,
);
const filterSummary = computed(() =>
  [favoritesOnly.value && 'Favorites', tracksFiltered.value && trackSummary.value].filter(Boolean).join(', '),
);
const queryText = ref('');
// The conference time zone, or the device time zone when the setting to use the conference one is off.
const timeZone = computed<string>(() => store.getters.scheduleTimeZone);
const hour24 = computed<boolean>(() => store.getters.hour24);
const days = computed<ScheduleDayTab[]>(() =>
  store.state.sessions.schedule.map((day: any) => ({
    date: day.date,
    label: formatDayShort(day.date),
    fullLabel: formatDayLong(day.date),
  })),
);
// The picked day, or the first day until one is picked
const selectedDay = ref('');
const shownDay = computed(() => selectedDay.value || days.value[0]?.date || '');
const allGroupedRef = ref<GroupedSession[]>([]);
const allGroupedComputed = computed(() => {
  return allGroupedRef.value;
});

const slidingItem = ref(null);
const page = ref<InstanceType<typeof IonPage> | null>(null);
const content = ref<InstanceType<typeof IonContent> | null>(null);
const presentingElement = ref<HTMLElement | null>(null);

const groupedByStartTime = (sessions: Session[]): GroupedSession[] => {
  const sortedSessions = [...sessions].sort((a, b) => Date.parse(a.timeStart) - Date.parse(b.timeStart));

  const groups: { [key: string]: Session[] } = {};

  // Group sessions by their group time
  sortedSessions.forEach((session) => {
    const groupTime = session.groupTime;
    if (!groups[groupTime]) {
      groups[groupTime] = [];
    }
    groups[groupTime].push(session);
  });

  // Convert groups object to array format, using the group time as the heading
  return Object.entries(groups).map(([groupTime, sessions]) => ({
    startTime: groupTime,
    sessions,
    id: groupTime,
  }));
};

const allGrouped = computed(() => {
  const sessions: Session[] = favoritesOnly.value ? store.getters.favoritesFiltered : store.getters.allFiltered;
  return groupedByStartTime(sessions.filter((session) => session.date === shownDay.value));
});

watch(allGrouped, (newValue) => {
  allGroupedRef.value = newValue;
});

const selectDay = (date: string) => {
  selectedDay.value = date;
  content.value?.$el.scrollToTop();
};

const addFavorite = async (event: any, session: any) => {
  if (store.state.sessions.favoriteSessions.indexOf(session.id) !== -1) {
    removeFavorite(event, session, 'Favorite already added');
  } else {
    store.dispatch('addFavorite', session.id);

    const alert = await alertController.create({
      header: 'Favorite Added',
      buttons: [
        {
          text: 'OK',
          handler: () => {
            const slidingItem = event.target.closest('ion-item-sliding');
            slidingItem.close();
          },
        },
      ],
    });
    await alert.present();
  }
};

const removeFavorite = async (event: any, session: any, title: any) => {
  const alert = await alertController.create({
    header: title,
    message: 'Would you like to remove this session from your favorites?',
    buttons: [
      {
        text: 'Cancel',
        handler: () => {
          const slidingItem = event.target.closest('ion-item-sliding');
          slidingItem.close();
        },
      },
      {
        text: 'Remove',
        handler: () => {
          store.dispatch('removeFavorite', session.id);

          const slidingItem = event.target.closest('ion-item-sliding');
          slidingItem.close();
        },
      },
    ],
  });
  await alert.present();
};

const presentFilter = async () => {
  if (!presentingElement.value) return;

  const modal = await modalController.create({
    component: SessionListFilter,
    presentingElement: presentingElement.value,
    componentProps: {
      excludedTracks: store.state.sessions.trackFilters,
      allTracks: store.getters.allTracksFilter,
      favoritesOnly: favoritesOnly.value,
    },
  });

  modal.onDidDismiss<ScheduleFilter>().then(({ data }) => {
    if (data) {
      store.dispatch('updateTrackFilters', data.trackFilters);
      favoritesOnly.value = data.favoritesOnly;
    }
  });

  await modal.present();
};

const updateSearchTerm = (e: any) => {
  store.dispatch('setSearchText', e.detail.value);
};

// Cancelling hides the searchbar before it reports its cleared value, so clear the search here.
const cancelSearch = (): void => {
  showSearchbar.value = false;
  queryText.value = '';
  store.dispatch('setSearchText', '');
};

const openSocial = async (network: string) => {
  const loading = await loadingController.create({
    message: `Posting to ${network}`,
    duration: 1000,
  });
  await loading.present();
};

const checkAndLoadData = async () => {
  if (allGroupedRef.value.length === 0) {
    await store.dispatch('loadSessionData');
    await store.dispatch('loadSpeakerData');
    await store.dispatch('fetchTracks');
  }
};

onMounted(() => {
  menuController.enable(true);
  checkAndLoadData();
  if (page.value) {
    presentingElement.value = page.value.$el;
  }
});
</script>
