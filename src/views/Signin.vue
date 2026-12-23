<template>
  <ion-page class="page-signin">
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-menu-button></ion-menu-button>
        </ion-buttons>
        <ion-title>Sign In</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="grouped">
      <div class="form-header">
        <div class="form-logo" aria-hidden="true"></div>
        <h1>Welcome back</h1>
        <ion-text color="medium">
          <p>Sign in to save your favorite sessions.</p>
        </ion-text>
      </div>

      <form @submit.prevent="onSignin" novalidate>
        <template v-if="isIos">
          <ion-list inset>
            <ion-item>
              <ion-input
                label="Username"
                placeholder="Enter your username"
                v-model="signin.username"
                name="username"
                type="text"
                :spellcheck="false"
                autocapitalize="off"
                autocomplete="username"
                enterkeyhint="next"
                aria-describedby="signin-hint"
                :class="fieldClasses('username')"
                @ionBlur="touched.username = true"
                required
              ></ion-input>
            </ion-item>
            <ion-item>
              <ion-input
                label="Password"
                placeholder="Enter your password"
                v-model="signin.password"
                name="password"
                type="password"
                autocomplete="current-password"
                enterkeyhint="go"
                aria-describedby="signin-hint"
                :class="fieldClasses('password')"
                @ionBlur="touched.password = true"
                required
              >
                <ion-input-password-toggle slot="end"></ion-input-password-toggle>
              </ion-input>
            </ion-item>
          </ion-list>
          <ion-note id="signin-hint" class="group-footer form-hint" :class="{ 'form-hint-error': missing }">
            {{ missing }}
          </ion-note>
        </template>

        <div v-else class="form-fields">
          <ion-input
            label-placement="floating"
            fill="solid"
            v-model="signin.username"
            name="username"
            type="text"
            :spellcheck="false"
            autocapitalize="off"
            autocomplete="username"
            enterkeyhint="next"
            placeholder="Enter your username"
            error-text="Username is required"
            :class="fieldClasses('username')"
            @ionBlur="touched.username = true"
            required
          >
            <div slot="label">Username <ion-text color="danger" aria-hidden="true">*</ion-text></div>
          </ion-input>
          <ion-input
            label-placement="floating"
            fill="solid"
            v-model="signin.password"
            name="password"
            type="password"
            autocomplete="current-password"
            enterkeyhint="go"
            placeholder="Enter your password"
            error-text="Password is required"
            :class="fieldClasses('password')"
            @ionBlur="touched.password = true"
            required
          >
            <div slot="label">Password <ion-text color="danger" aria-hidden="true">*</ion-text></div>
            <ion-input-password-toggle slot="end"></ion-input-password-toggle>
          </ion-input>
        </div>

        <div class="form-actions">
          <ion-button type="submit" expand="block">Sign In</ion-button>
        </div>
        <p class="form-switch">
          Don't have an account?
          <ion-button @click="onSignup" fill="clear" size="small">Sign up</ion-button>
        </p>
      </form>

      <ion-note class="form-demo-note">
        <ion-icon :icon="informationCircleOutline" aria-hidden="true"></ion-icon>
        This demo accepts any username and password.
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
  IonInput,
  IonInputPasswordToggle,
  IonItem,
  IonList,
  IonNote,
  IonText,
  getMode,
  useIonRouter,
} from '@ionic/vue';
import { informationCircleOutline } from 'ionicons/icons';

import { useRequiredFields } from '@/composables/useRequiredFields';
import { useStore } from '@/store';

const isIos = getMode() === 'ios';

const ionRouter = useIonRouter();
const store = useStore();

const {
  values: signin,
  touched,
  fieldClasses,
  missing,
  validate,
} = useRequiredFields({ username: 'Username', password: 'Password' });

const onSignin = async () => {
  if (validate()) {
    await store.dispatch('logIn', signin.username);
    ionRouter.navigate('/tabs/schedule', 'root', 'push');
  }
};

const onSignup = () => {
  ionRouter.navigate('/signup', 'root', 'push');
};
</script>
