<template>
  <ion-page class="page-signup">
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-menu-button></ion-menu-button>
        </ion-buttons>
        <ion-title>Sign Up</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="grouped">
      <div class="form-header">
        <div class="form-logo" aria-hidden="true"></div>
        <h1>Create your account</h1>
        <ion-text color="medium">
          <p>Keep your favorite sessions across visits.</p>
        </ion-text>
      </div>

      <form @submit.prevent="onSignup" novalidate>
        <template v-if="isIos">
          <ion-list inset>
            <ion-item>
              <ion-input
                label="Username"
                placeholder="Choose a username"
                v-model="signup.username"
                name="username"
                type="text"
                :spellcheck="false"
                autocapitalize="off"
                autocomplete="username"
                enterkeyhint="next"
                aria-describedby="signup-hint"
                :class="fieldClasses('username')"
                @ionBlur="touched.username = true"
                required
              ></ion-input>
            </ion-item>
            <ion-item>
              <ion-input
                label="Password"
                placeholder="Choose a password"
                v-model="signup.password"
                name="password"
                type="password"
                autocomplete="new-password"
                enterkeyhint="go"
                aria-describedby="signup-hint"
                :class="fieldClasses('password')"
                @ionBlur="touched.password = true"
                required
              >
                <ion-input-password-toggle slot="end"></ion-input-password-toggle>
              </ion-input>
            </ion-item>
          </ion-list>
          <ion-note id="signup-hint" class="group-footer form-hint" :class="{ 'form-hint-error': missing }">
            {{ missing }}
          </ion-note>
        </template>

        <div v-else class="form-fields">
          <ion-input
            label-placement="floating"
            fill="solid"
            v-model="signup.username"
            name="username"
            type="text"
            :spellcheck="false"
            autocapitalize="off"
            autocomplete="username"
            enterkeyhint="next"
            placeholder="Choose a username"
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
            v-model="signup.password"
            name="password"
            type="password"
            autocomplete="new-password"
            enterkeyhint="go"
            placeholder="Choose a password"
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
          <ion-button type="submit" expand="block">Create Account</ion-button>
        </div>
        <p class="form-switch">
          Already have an account?
          <ion-button @click="onSignin" fill="clear" size="small">Sign in</ion-button>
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
  values: signup,
  touched,
  fieldClasses,
  missing,
  validate,
} = useRequiredFields({ username: 'Username', password: 'Password' });

const onSignup = async () => {
  if (validate()) {
    await store.dispatch('signUp', signup.username);
    ionRouter.navigate('/tabs/schedule', 'root', 'push');
  }
};

const onSignin = () => {
  ionRouter.navigate('/signin', 'root', 'push');
};
</script>
