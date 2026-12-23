<template>
  <ion-page>
    <ion-header :translucent="true">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button :default-href="defaultHref"></ion-back-button>
        </ion-buttons>
        <ion-buttons slot="end">
          <ion-button :aria-label="isFavorite ? 'Remove favorite' : 'Add favorite'" @click="toggleFavorite">
            <ion-icon v-if="!isFavorite" slot="icon-only" :icon="starOutline"></ion-icon>
            <ion-icon v-if="isFavorite" slot="icon-only" :icon="star"></ion-icon>
          </ion-button>
          <ion-button aria-label="Share" @click="openShare">
            <ion-icon slot="icon-only" :ios="shareOutline" :md="shareSharp"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content :fullscreen="true" class="grouped">
      <template v-if="session">
        <div class="session-header">
          <div v-if="session.categories.length" class="category-chips">
            <ion-chip
              v-for="category in session.categories"
              :key="category"
              class="category-chip"
              :style="{ '--category-color': `var(--ion-color-${category.toLowerCase()})` }"
              >{{ category }}</ion-chip
            >
          </div>
          <div v-else-if="session.eventType" class="category-chips">
            <ion-chip class="event-badge">{{ session.eventType }}</ion-chip>
          </div>
          <h1>{{ session.name }}</h1>
        </div>

        <div class="session-info">
          <div class="session-when">
            <div class="date-tile" aria-hidden="true">
              <span class="date-tile-month">{{ monthDay(session.timeStart, timeZone).month }}</span>
              <span class="date-tile-day">{{ monthDay(session.timeStart, timeZone).day }}</span>
            </div>
            <div>
              <p class="session-date">
                {{ weekdayAndDate(session.timeStart, timeZone).weekday
                }}<span class="session-date-rest">{{ weekdayAndDate(session.timeStart, timeZone).rest }}</span>
              </p>
              <p class="session-time">
                {{ formatTime(session.timeStart, timeZone, hour24) }} &ndash;
                {{ formatTime(session.timeEnd, timeZone, hour24) }}
              </p>
              <p class="session-duration">{{ formatDuration(session.timeStart, session.timeEnd) }}</p>
            </div>
          </div>
          <p class="session-location">
            <ion-icon :icon="locationOutline" aria-hidden="true"></ion-icon>
            {{ session.location }}
          </p>
        </div>

        <p v-if="session.description" class="description">{{ session.description }}</p>

        <template v-if="speakers.length">
          <ion-list-header :class="isIos ? 'group-header' : 'category-header'">Speakers</ion-list-header>
          <ion-list :inset="isIos" :lines="isIos ? 'full' : 'inset'">
            <ion-item v-for="speaker in speakers" :key="speaker.id" :router-link="speakerLink(speaker)" :detail="true">
              <ion-avatar slot="start">
                <img :src="speaker.profilePic" alt="" />
              </ion-avatar>
              <ion-label>
                <h3>{{ speaker.name }}</h3>
                <p>{{ speaker.title }}</p>
              </ion-label>
            </ion-item>
          </ion-list>
        </template>
      </template>
    </ion-content>
  </ion-page>
</template>

<style scoped>
.session-header {
  padding: 16px 16px 0;
}

.ios .session-header {
  padding-inline: 20px;
}

.session-header .category-chips {
  margin-bottom: 12px;
}

.session-header h1 {
  margin: 0;

  font-size: 26px;
  font-weight: 600;
}

/* The time leads the session, beside a date tile like a calendar's */
.session-info {
  padding: 20px 16px 16px;
}

.ios .session-info {
  padding-inline: 20px;
}

.session-when {
  display: flex;

  align-items: center;

  gap: 16px;
}

.date-tile {
  display: flex;

  flex: none;
  flex-direction: column;
  align-items: center;

  width: 68px;

  overflow: hidden;
}

.date-tile-month {
  width: 100%;

  font-size: 13px;
  font-weight: 600;

  letter-spacing: 0.06em;

  text-align: center;
  text-transform: uppercase;
}

.date-tile-day {
  font-size: 30px;

  line-height: 1.15;
}

/* iOS shows the month in the primary color over a light day number, like a calendar */
.ios .date-tile {
  padding: 8px 0 10px;

  border-radius: 14px;

  background: var(--ion-item-background, #ffffff);
}

.ios .date-tile-month {
  color: var(--ion-color-primary);
}

.ios .date-tile-day {
  font-weight: 300;
}

/* Material Design 2 shows the tile as a raised surface with the month on a primary band */
.md .date-tile {
  padding-bottom: 6px;

  border-radius: 4px;

  background: var(--ion-card-background, #ffffff);

  box-shadow:
    0 2px 1px -1px rgb(0 0 0 / 20%),
    0 1px 1px 0 rgb(0 0 0 / 14%),
    0 1px 3px 0 rgb(0 0 0 / 12%);
}

.md .date-tile-month {
  margin-bottom: 4px;

  padding: 4px 0;

  background: var(--ion-color-primary);
  color: var(--ion-color-primary-contrast);

  font-size: 12px;
  font-weight: 500;
}

.md .date-tile-day {
  font-weight: 400;
}

.session-when p {
  margin: 0;
}

.session-date {
  color: var(--ion-text-color-step-400, #666666);

  font-size: 15px;
}

/* The date tile shows the month and day, so they are only read out to screen readers */
.session-date-rest {
  position: absolute;
  width: 1px;
  height: 1px;
  white-space: nowrap;
  overflow: hidden;
  clip-path: inset(50%);
}

/* The start and end times are the largest metadata so they scan at a glance */
.session-time {
  margin-top: 2px;

  font-size: 22px;
  font-weight: 600;

  line-height: 1.2;
}

.md .session-time {
  font-size: 20px;
  font-weight: 500;
}

.session-duration {
  margin-top: 2px;

  color: var(--ion-text-color-step-300, #4d4d4d);

  font-size: 14px;
}

.session-location {
  display: flex;

  align-items: center;

  margin: 24px 0 0;

  color: var(--ion-text-color-step-250, #404040);

  font-size: 15px;

  gap: 8px;
}

.session-location ion-icon {
  flex: none;

  color: var(--ion-color-primary);

  font-size: 18px;
}

/* Material Design 2 shows icons in a medium emphasis grey */
.md .session-location ion-icon {
  color: rgba(var(--ion-text-color-rgb, 0, 0, 0), 0.54);
}

.description {
  margin: 0;

  padding: 0 16px 8px;

  font-size: 15px;

  line-height: 1.5;
}

/* iOS sets body text a little tighter than Material Design */
.ios .description {
  padding-inline: 20px;

  line-height: 1.4;
}

/* The speaker titles use the secondary text color so they stay readable on the grouped list */
.ios ion-item p {
  color: var(--ion-text-color-step-400, #666666);
}

/* Material Design 2 shows the Speakers heading in secondary text so it reads as a label rather than a link */
.md ion-list-header {
  --color: var(--ion-text-color-step-400, #666666);
}

/* The dividers only separate speakers, so the last row has none */
.md ion-item:last-child {
  --inner-border-width: 0;
}
</style>

<script setup lang="ts">
import {
  IonPage,
  IonHeader,
  IonToolbar,
  IonButtons,
  IonButton,
  IonIcon,
  IonContent,
  IonList,
  IonLabel,
  IonItem,
  IonBackButton,
  IonAvatar,
  IonChip,
  IonListHeader,
  actionSheetController,
  getMode,
} from '@ionic/vue';
import { locationOutline, shareOutline, shareSharp, star, starOutline } from 'ionicons/icons';
import { ref, computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';

import { useStore } from '@/store';
import type { Session } from '@/store/modules/sessions';
import type { Speaker } from '@/store/modules/speakers';
import { formatDuration, formatTime, monthDay, weekdayAndDate } from '@/util/scheduleTime';

const route = useRoute();
const store = useStore();
const defaultHref = '/tabs/schedule';
const isIos = getMode() === 'ios';

const session = ref<Session>();
// The conference time zone, or the device time zone when the setting to use the conference one is off.
const timeZone = computed<string>(() => store.getters.scheduleTimeZone);
const hour24 = computed<boolean>(() => store.getters.hour24);
const isFavorite = computed(() => {
  if (!session.value) return false;
  return store.state.sessions.favoriteSessions.includes(session.value.id);
});

// The speakers of the session, in the order the session lists them
const speakers = computed<Speaker[]>(() =>
  (session.value?.speakerIds ?? [])
    .map((id) => store.getters.getSpeakerById(id))
    .filter((speaker): speaker is Speaker => Boolean(speaker)),
);

// Opens the speaker in the tab the session was opened from, so going back returns to the session.
const speakerLink = (speaker: Speaker): string => {
  const tab = route.path.startsWith('/tabs/speakers') ? 'speakers' : 'schedule';
  return `/tabs/${tab}/speaker/${speaker.id}`;
};

const toggleFavorite = () => {
  if (!session.value) return;

  if (isFavorite.value) {
    store.dispatch('removeFavorite', session.value.id);
  } else {
    store.dispatch('addFavorite', session.value.id);
  }
};

const openShare = async () => {
  if (!session.value) return;

  const actionSheet = await actionSheetController.create({
    header: 'Share ' + session.value.name,
    buttons: [
      {
        text: 'Copy Link',
        handler: () => {
          navigator.clipboard.writeText(window.location.href);
        },
      },
      {
        text: 'Share via ...',
      },
      {
        text: 'Cancel',
        role: 'cancel',
      },
    ],
  });

  await actionSheet.present();
};

onMounted(async () => {
  // Check if sessions are loaded, if not load them
  if (store.state.sessions.sessions.length === 0) {
    await store.dispatch('loadSessionData');
  }
  if (store.state.speakers.speakers.length === 0) {
    await store.dispatch('loadSpeakerData');
  }

  session.value = store.state.sessions.sessions.find((s) => s.id === parseInt(route.params.sessionId.toString()));
});
</script>
