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

    <ion-content ref="content" :fullscreen="true" :scroll-events="true" @ion-scroll="onScroll($event.detail.scrollTop)">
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
          :class="['filter-chip', 'ion-activatable', { 'filter-chip-selected': categoriesFiltered }]"
          aria-haspopup="dialog"
          @click="presentFilter"
        >
          <ion-icon v-if="categoriesFiltered" :icon="checkmark" aria-hidden="true"></ion-icon>
          {{ categoriesFiltered ? categorySummary : 'Categories' }}
          <ion-icon :icon="caretDown" aria-hidden="true"></ion-icon>
          <ion-ripple-effect></ion-ripple-effect>
        </button>
      </div>

      <ion-list class="session-list" lines="none" v-show="allGroupedComputed?.length > 0">
        <ion-item-group v-for="group in allGroupedComputed" :key="group.id" :hidden="group.hide">
          <ion-item-divider sticky>
            <ion-label>{{ formatTime(group.startTime, timeZone, hour24) }}</ion-label>
          </ion-item-divider>

          <!-- Each session is a card tinted in its first category color, and general events like meals have no category -->
          <ion-item-sliding
            v-for="session in group.sessions"
            :key="session.id"
            :class="['session-card', { 'session-card-general': !session.categories.length }]"
            :style="
              session.categories.length
                ? {
                    '--category-color': categoryColor(session.categories[0]),
                    '--category-surface': categorySurface(session.categories[0]),
                  }
                : undefined
            "
            :hidden="session.hide"
            ref="slidingItem"
          >
            <ion-item :router-link="'/tabs/schedule/session/' + session.id" :detail="false">
              <ion-label>
                <div v-if="session.categories.length" class="category-chips">
                  <ion-chip
                    v-for="category in session.categories"
                    :key="category"
                    class="category-chip"
                    :style="{ '--category-color': categoryColor(category) }"
                    >{{ category }}</ion-chip
                  >
                </div>
                <div v-else-if="session.eventType" class="category-chips">
                  <ion-chip class="event-badge">{{ session.eventType }}</ion-chip>
                </div>
                <h3>{{ session.name }}</h3>
                <p>
                  {{ formatTime(session.timeStart, timeZone, hour24) }} &ndash;
                  {{ formatTime(session.timeEnd, timeZone, hour24) }} &middot; {{ session.location }}
                </p>
                <div v-if="sessionSpeakers(session).length" class="session-speakers">
                  <span class="speaker-avatars" aria-hidden="true">
                    <ion-avatar v-for="speaker in sessionSpeakers(session)" :key="speaker.id"
                      ><img :src="speaker.profilePic" alt=""
                    /></ion-avatar>
                  </span>
                  <span>{{ speakerNames(session) }}</span>
                </div>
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

      <ion-fab ref="fab" slot="fixed" vertical="bottom" horizontal="end" :class="{ 'fab-hidden': fabHidden }">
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
          <ion-fab-button color="x" aria-label="X" @click="openSocial('X')">
            <ion-icon :icon="logoX"></ion-icon>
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

ion-fab {
  transition:
    transform 200ms ease-out,
    opacity 200ms ease-out;
}

ion-fab.fab-hidden {
  transform: translateY(calc(100% + 16px + var(--ion-safe-area-bottom, 0px)));

  opacity: 0;

  pointer-events: none;
}

@media (prefers-reduced-motion: reduce) {
  ion-fab {
    transition: none;
  }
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

/* Material Design 2 outlined chips sit on the page surface rather than a gray fill */
.filter-chip {
  display: inline-flex;
  position: relative;
  align-items: center;
  gap: 4px;
  height: 32px;
  padding: 0 12px;
  overflow: hidden;
  border: 1px solid rgba(var(--ion-text-color-rgb, 0, 0, 0), 0.12);
  border-radius: 16px;
  background: transparent;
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
  border-color: transparent;
  background: rgba(var(--ion-color-primary-rgb), 0.12);
  color: var(--ion-color-primary);
}

.favorite-indicator {
  font-size: 16px;
}

.session-list {
  /* Leaves room below the last session for the share button and the bottom safe area */
  padding-bottom: calc(88px + var(--ion-safe-area-bottom, 0px));

  background: transparent;
}

/* Bold time headers on the page background, which stick to the top while their sessions scroll */
ion-item-divider {
  --background: var(--ion-background-color, #ffffff);
  --color: var(--ion-text-color, #000000);
  --padding-start: 16px;

  min-height: 40px;

  border: 0;

  font-size: 15px;
  font-weight: 700;
}

/* Ionic gives sliding items the full width, so let the margins narrow it instead */
.session-card {
  --session-card-background: var(--category-surface);

  width: auto;

  margin: 0 16px 10px;

  border-radius: 10px;

  box-shadow: var(--session-card-outline, none);

  overflow: hidden;
}

/* Material Design 2 cards are raised surfaces */
.md .session-card {
  border-radius: 4px;

  box-shadow: var(--session-card-shadow);
}

/* Cards are filled with their category surface and marked by a leading accent in the category color where the theme shows one */
.session-card ion-item {
  --background: var(--session-card-background);
  --padding-start: 16px;
  --inner-padding-end: 12px;

  border-inline-start: var(--session-card-accent-width) solid var(--category-color);
}

/* General events like meals have no category, so their cards use the General category colors */
.session-card-general {
  --category-color: var(--ion-color-general);
  --category-surface: var(--ion-color-general-surface);
}

.session-card ion-label {
  margin: 14px 0;
}

.session-card h3 {
  margin: 8px 0 2px;

  font-size: 17px;
  font-weight: 600;
}

/* Secondary text uses a darker step than the iOS default so it stays readable on tinted cards */
.session-card p {
  color: var(--ion-text-color-step-400, #666666);

  font-size: 14px;
}

.session-speakers {
  display: flex;

  align-items: center;

  margin-top: 10px;

  color: var(--ion-text-color-step-250, #404040);

  font-size: 13px;

  gap: 8px;
}

/* Speaker photos overlap like a stack */
.speaker-avatars {
  display: flex;
}

.speaker-avatars ion-avatar {
  width: 26px;
  height: 26px;

  border: 2px solid var(--session-card-background);
}

.speaker-avatars ion-avatar + ion-avatar {
  margin-inline-start: -8px;
}
</style>

<script setup lang="ts">
import {
  IonPage,
  IonHeader,
  IonTitle,
  IonToolbar,
  IonButtons,
  IonAvatar,
  IonChip,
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
  logoX,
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
import { GENERAL_FILTER } from '@/store/modules/sessions';
import type { Speaker } from '@/store/modules/speakers';
import { dayParts, formatDayLong, formatTime } from '@/util/scheduleTime';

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
const allCategoryNames = computed<string[]>(() =>
  store.getters.allCategoriesFilter.map((category: { name: string }) => category.name),
);
const shownCategoryNames = computed(() =>
  allCategoryNames.value.filter((name) => store.state.sessions.categoryFilters.includes(name)),
);
const generalShown = computed(() => store.state.sessions.categoryFilters.includes(GENERAL_FILTER));
const categoriesFiltered = computed(
  () => shownCategoryNames.value.length < allCategoryNames.value.length || !generalShown.value,
);
// The Categories chip text, such as "Design" or "3 of 7 Categories", noting when General events are hidden too
const categorySummary = computed(() => {
  const categories =
    shownCategoryNames.value.length === 1
      ? shownCategoryNames.value[0]
      : `${shownCategoryNames.value.length} of ${allCategoryNames.value.length} Categories`;
  if (generalShown.value) {
    return categories;
  }
  return shownCategoryNames.value.length === allCategoryNames.value.length ? 'No General' : `${categories}, No General`;
});
const filterSummary = computed(() =>
  [favoritesOnly.value && 'Favorites', categoriesFiltered.value && categorySummary.value].filter(Boolean).join(', '),
);
const queryText = ref('');
// The conference time zone, or the device time zone when the setting to use the conference one is off.
const timeZone = computed<string>(() => store.getters.scheduleTimeZone);
const hour24 = computed<boolean>(() => store.getters.hour24);
const days = computed<ScheduleDayTab[]>(() =>
  store.state.sessions.schedule.map((day: any) => ({
    date: day.date,
    ...dayParts(day.date),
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
const fab = ref<InstanceType<typeof IonFab> | null>(null);

// The share button slides away while scrolling down so it does not cover the sessions
const fabHidden = ref(false);
let lastScrollTop = 0;
const onScroll = async (scrollTop: number) => {
  const delta = scrollTop - lastScrollTop;
  // Ignore small movements so the button does not flicker
  if (Math.abs(delta) < 8) {
    return;
  }
  lastScrollTop = scrollTop;
  // At the end of the list there is room for the button below the last session, so it comes back
  const scrollElement = await (content.value?.$el as HTMLIonContentElement | undefined)?.getScrollElement();
  const atEnd = !!scrollElement && scrollElement.scrollHeight - scrollElement.clientHeight - scrollTop < 24;
  fabHidden.value = delta > 0 && scrollTop > 56 && !atEnd;
  // Scrolling the button away also closes its list of networks
  if (fabHidden.value) {
    (fab.value?.$el as HTMLIonFabElement | undefined)?.close();
  }
};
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

// The theme color of a category, for example "var(--ion-color-vue)"
const categoryColor = (category: string): string => `var(--ion-color-${category.toLowerCase()})`;

// The card surface of a category, for example "var(--ion-color-design-surface)"
const categorySurface = (category: string): string => `var(--ion-color-${category.toLowerCase()}-surface)`;

// The speakers of a session, in the order the session lists them
const sessionSpeakers = (session: Session): Speaker[] =>
  (session.speakerIds ?? [])
    .map((id) => store.getters.getSpeakerById(id))
    .filter((speaker): speaker is Speaker => Boolean(speaker));

// The speaker names of a session, for example "Burt Bear, Rachel Rabbit"
const speakerNames = (session: Session): string =>
  sessionSpeakers(session)
    .map((speaker) => speaker.name)
    .join(', ');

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
      excludedCategories: store.state.sessions.categoryFilters,
      allCategories: store.getters.allCategoriesFilter,
      favoritesOnly: favoritesOnly.value,
    },
  });

  modal.onDidDismiss<ScheduleFilter>().then(({ data }) => {
    if (data) {
      store.dispatch('updateCategoryFilters', data.categoryFilters);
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
    await store.dispatch('fetchCategories');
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
