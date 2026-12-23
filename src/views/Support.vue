<template>
  <ion-page ref="page" class="page-support">
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-menu-button></ion-menu-button>
        </ion-buttons>
        <ion-title>Support</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content ref="content" class="grouped">
      <div class="form-header">
        <div class="form-logo form-logo-small" aria-hidden="true"></div>
        <h1>How can we help?</h1>
        <ion-text color="medium">
          <p>Send the conference team a message.</p>
        </ion-text>
      </div>

      <form @submit.prevent="submit" novalidate>
        <template v-if="isIos">
          <ion-list inset>
            <ion-item>
              <ion-textarea
                label="Message"
                label-placement="stacked"
                placeholder="Describe your question or issue"
                v-model="support.message"
                name="supportQuestion"
                :rows="6"
                ref="field"
                aria-describedby="support-hint"
                :class="fieldClasses('message')"
                @ionBlur="touched.message = true"
                required
              ></ion-textarea>
            </ion-item>
          </ion-list>
          <ion-note id="support-hint" class="group-footer form-hint" :class="{ 'form-hint-error': missing }">
            {{ missing ?? 'Ask a question or tell us what went wrong' }}
          </ion-note>
        </template>

        <div v-else class="form-fields">
          <ion-textarea
            label="Message"
            label-placement="floating"
            fill="solid"
            v-model="support.message"
            name="supportQuestion"
            :rows="6"
            ref="field"
            placeholder="Describe your question or issue"
            error-text="Support message is required"
            :class="fieldClasses('message')"
            @ionBlur="touched.message = true"
            required
          ></ion-textarea>
        </div>

        <div class="form-actions">
          <ion-button expand="block" type="submit">Send</ion-button>
        </div>
      </form>

      <ion-note class="form-demo-note">
        <ion-icon :icon="informationCircleOutline" aria-hidden="true"></ion-icon>
        This is a demo. No real support requests will be submitted.
      </ion-note>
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
  IonButton,
  IonContent,
  IonTitle,
  IonIcon,
  IonItem,
  IonList,
  IonNote,
  IonText,
  IonTextarea,
  alertController,
  getMode,
  toastController,
} from '@ionic/vue';
import { informationCircleOutline } from 'ionicons/icons';
import { onMounted, onUnmounted, useTemplateRef } from 'vue';
import { onBeforeRouteLeave } from 'vue-router';

import { useRequiredFields } from '@/composables/useRequiredFields';

const isIos = getMode() === 'ios';

const page = useTemplateRef<{ $el: HTMLElement }>('page');
const content = useTemplateRef<{ $el: HTMLIonContentElement }>('content');
const field = useTemplateRef<{ $el: HTMLElement }>('field');

const {
  values: support,
  touched,
  fieldClasses,
  missing,
  validate,
  reset,
} = useRequiredFields({ message: 'Support message' });

// On a short Android screen, showing the whole message above the keyboard would leave the logo cut off under the
// toolbar, so start the page at the heading instead
const keepLogoClear = async () => {
  const pageEl = page.value?.$el;
  const fieldEl = field.value?.$el;
  if (isIos || !pageEl || !content.value || !fieldEl?.contains(document.activeElement)) {
    return;
  }

  const scrollEl = await content.value.$el.getScrollElement();
  const top = scrollEl.getBoundingClientRect().top - scrollEl.scrollTop;
  // Positions within the page, whatever it is scrolled to now
  const offset = (el: Element | null): { top: number; bottom: number } => {
    const rect = el?.getBoundingClientRect() ?? { top: 0, bottom: 0 };
    return { top: rect.top - top, bottom: rect.bottom - top };
  };
  const logo = offset(pageEl.querySelector('.form-logo'));
  const heading = offset(pageEl.querySelector('.form-header h1'));
  const message = offset(fieldEl);

  // The least the page has to scroll to show the whole message
  const needed = message.bottom - scrollEl.clientHeight;
  const cutsLogo = needed > logo.top && needed < logo.bottom;
  const atHeading = heading.top - 8;
  if (cutsLogo && message.bottom - atHeading <= scrollEl.clientHeight) {
    scrollEl.scrollTo({ top: atHeading, behavior: 'smooth' });
  }
};

onMounted(() => window.addEventListener('ionKeyboardDidShow', keepLogoClear));
onUnmounted(() => window.removeEventListener('ionKeyboardDidShow', keepLogoClear));

// Leaving with an unsent message asks first, so it is not lost by accident.
onBeforeRouteLeave(async () => {
  if (!support.message.trim()) {
    return true;
  }

  const alert = await alertController.create({
    header: 'Leave this page?',
    message: 'Are you sure you want to leave this page? Your support message will not be submitted.',
    buttons: [
      { text: 'Stay', role: 'cancel' },
      { text: 'Leave', role: 'confirm' },
    ],
  });
  await alert.present();
  const { role } = await alert.onDidDismiss();
  return role !== 'cancel';
});

const submit = async () => {
  if (!validate()) {
    return;
  }

  reset();

  // Replace a confirmation that is still open, so two quick sends do not stack their toasts
  if (await toastController.getTop()) {
    await toastController.dismiss();
  }

  const toast = await toastController.create({
    message: 'Your message was not sent. This is a demo.',
    duration: 3000,
  });
  await toast.present();
};
</script>
