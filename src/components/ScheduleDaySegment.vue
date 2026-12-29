<template>
  <ion-segment :value="value" @ionChange="onChange">
    <ion-segment-button v-for="day in days" :key="day.date" :value="day.date" :aria-label="day.fullLabel">
      <ion-label>{{ day.label }}</ion-label>
    </ion-segment-button>
  </ion-segment>
</template>

<script setup lang="ts">
import type { SegmentCustomEvent } from '@ionic/vue';
import { IonLabel, IonSegment, IonSegmentButton } from '@ionic/vue';

export interface ScheduleDayTab {
  // The schedule day (YYYY-MM-DD)
  date: string;
  // Short label, for example "Wed 15"
  label: string;
  // Full day for screen readers, for example "Wednesday, May 15"
  fullLabel: string;
}

defineProps<{ days: ScheduleDayTab[]; value: string }>();

const emit = defineEmits<{ select: [date: string] }>();

const onChange = (event: SegmentCustomEvent) => emit('select', String(event.detail.value));
</script>
