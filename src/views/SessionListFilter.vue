<template>
  <ion-page>
    <ion-header :translucent="true">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-button v-if="isIos" @click="dismiss">Cancel</ion-button>
          <ion-button v-else @click="reset">Reset</ion-button>
        </ion-buttons>

        <ion-title>Filter Sessions</ion-title>

        <ion-buttons slot="end">
          <ion-button @click="applyFilters" strong>Done</ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <ion-list :lines="isIos ? 'inset' : 'full'">
        <ion-item>
          <ion-icon slot="start" :icon="star" color="medium"></ion-icon>

          <ion-toggle v-model="showFavoritesOnly">Favorites only</ion-toggle>
        </ion-item>
      </ion-list>

      <ion-list :lines="isIos ? 'inset' : 'full'">
        <ion-list-header>Categories</ion-list-header>

        <ion-item
          v-for="category in categoryRows"
          :key="category.name"
          :data-category="category.name.toLowerCase()"
          :style="{ '--category-color': category.color }"
        >
          <span class="category-dot" slot="start" aria-hidden="true"></span>

          <ion-checkbox v-model="category.isChecked">
            {{ category.name }}
          </ion-checkbox>
        </ion-item>
      </ion-list>
    </ion-content>

    <ion-footer :translucent="true">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-button @click="selectAll(false)">Deselect All</ion-button>
        </ion-buttons>
        <ion-buttons slot="end">
          <ion-button @click="selectAll(true)">Select All</ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-footer>
  </ion-page>
</template>

<style scoped>
/*
 * Material Design
 */
.md ion-toolbar ion-button {
  letter-spacing: 0;
  text-transform: capitalize;
}

.md ion-checkbox {
  --checkbox-background-checked: transparent;
  --border-color: transparent;
  --border-color-checked: transparent;
  --checkmark-color: var(--ion-color-primary);
}

.md ion-list {
  background: inherit;
}

/*
 * iOS
 */
.ios ion-list-header {
  margin-top: 10px;
}

/* Each category is marked by a dot in its color, centered under the Favorites star */
.category-dot {
  flex-shrink: 0;

  width: 12px;
  height: 12px;

  margin-inline: 7px 23px;

  border-radius: 50%;

  background: var(--category-color);
}

.md .category-dot {
  margin-inline: 6px 38px;
}
</style>

<script lang="ts" setup>
import {
  IonPage,
  IonHeader,
  IonToolbar,
  IonButtons,
  IonButton,
  IonContent,
  IonList,
  IonIcon,
  IonItem,
  IonTitle,
  IonListHeader,
  IonCheckbox,
  IonFooter,
  IonToggle,
  modalController,
  getMode,
} from '@ionic/vue';
import { star } from 'ionicons/icons';
import { ref, onMounted } from 'vue';

import store from '@/store';
import type { ScheduleFilter } from '@/store/modules/sessions';
import { GENERAL_FILTER } from '@/store/modules/sessions';

const isIos = getMode() === 'ios';

const props = defineProps({
  excludedCategories: {
    type: Array,
    default: () => [],
  },
  allCategories: {
    type: Array,
    default: () => [],
  },
  favoritesOnly: {
    type: Boolean,
    default: false,
  },
});

const showFavoritesOnly = ref(props.favoritesOnly);

// General and the conference categories, each with a checkbox
const categoryRows = ref<{ name: string; color: string; isChecked: boolean }[]>([]);
const isFirstLoad = store.state.sessions.isFirstLoad;

onMounted(() => {
  const availableCategories = props.allCategories.length ? props.allCategories : [];
  const categoryFilters = store.state.sessions.categoryFilters;

  // Events like meals have no category, so General is a separate row for general events
  const general = {
    name: GENERAL_FILTER,
    color: 'var(--ion-color-general)',
    isChecked: isFirstLoad ? true : categoryFilters.includes(GENERAL_FILTER),
  };

  // Sort the rows alphabetically by name
  categoryRows.value = [
    general,
    ...availableCategories.map((category: any) => ({
      name: category.name,
      color: `var(--ion-color-${category.name.toLowerCase()})`,
      isChecked: isFirstLoad ? true : categoryFilters.includes(category.name),
    })),
  ].sort((a, b) => a.name.localeCompare(b.name));

  if (isFirstLoad) store.commit('setFirstLoad', false);
});

const dismiss = () => modalController.dismiss();

const applyFilters = () => {
  const categoryFilters = categoryRows.value.filter((c) => c.isChecked).map((c) => c.name);
  const filter: ScheduleFilter = { categoryFilters, favoritesOnly: showFavoritesOnly.value };

  modalController.dismiss(filter);
};

const reset = () => {
  showFavoritesOnly.value = false;
  selectAll(false);
};

const selectAll = (check: boolean) => {
  categoryRows.value.forEach((category) => (category.isChecked = check));
};
</script>
