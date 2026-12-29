<template>
  <ion-segment :value="value" @ionChange="onChange">
    <ion-segment-button v-for="day in days" :key="day.date" :value="day.date" :aria-label="day.fullLabel">
      <ion-label>
        <span class="day-weekday">{{ day.weekday }}</span>
        <span class="day-number">{{ day.day }}</span>
      </ion-label>
    </ion-segment-button>
  </ion-segment>
</template>

<style scoped>
/* The day row shows a small weekday over a large day number */
.ios ion-segment {
  width: 100%;
}

ion-segment-button {
  min-height: 56px;
}

ion-segment-button ion-label {
  display: flex;

  flex-direction: column;
  align-items: center;

  line-height: 1.1;
}

.day-weekday {
  font-size: 12px;
  font-weight: 500;

  letter-spacing: 0.04em;

  text-transform: uppercase;
}

.day-number {
  font-size: 20px;
  font-weight: 700;
}
</style>

<script setup lang="ts">
import type { SegmentCustomEvent } from '@ionic/vue';
import { IonLabel, IonSegment, IonSegmentButton } from '@ionic/vue';

export interface ScheduleDayTab {
  // The schedule day (YYYY-MM-DD)
  date: string;
  // Short weekday, for example "Wed"
  weekday: string;
  // Day of the month, for example "15"
  day: string;
  // Full day for screen readers, for example "Wednesday, May 15"
  fullLabel: string;
}

defineProps<{ days: ScheduleDayTab[]; value: string }>();

const emit = defineEmits<{ select: [date: string] }>();

const onChange = (event: SegmentCustomEvent) => emit('select', String(event.detail.value));
</script>
