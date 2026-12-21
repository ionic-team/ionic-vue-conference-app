<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-menu-button></ion-menu-button>
        </ion-buttons>
        <ion-title>Account</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="grouped page-account">
      <div v-if="username" class="account-profile ion-text-center">
        <!-- Like a contacts app, tapping the picture changes it -->
        <button type="button" class="user-avatar-button" aria-label="Update Picture" @click="updatePicture">
          <ion-avatar class="user-avatar">
            <img :src="picture" alt="" />
          </ion-avatar>
          <span class="user-avatar-badge" aria-hidden="true">
            <ion-icon :icon="camera"></ion-icon>
          </span>
        </button>
        <h2 class="account-username">{{ username }}</h2>

        <ion-list inset>
          <ion-item button :detail="true" @click="updatePicture">Update Picture</ion-item>
          <ion-item button :detail="true" @click="changeUsername">Change Username</ion-item>
          <ion-item button :detail="true" @click="changePassword">Change Password</ion-item>
          <ion-item button :detail="true" @click="support">Support</ion-item>
        </ion-list>

        <ion-list inset>
          <ion-item button :detail="false" @click="logOutUser">
            <ion-label color="danger">Sign Out</ion-label>
          </ion-item>
        </ion-list>
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { CameraSource } from '@capacitor/camera';
import {
  IonPage,
  IonHeader,
  IonToolbar,
  IonButtons,
  IonMenuButton,
  IonContent,
  IonAvatar,
  IonIcon,
  IonList,
  IonItem,
  IonLabel,
  IonTitle,
  actionSheetController,
  alertController,
  toastController,
  useIonRouter,
} from '@ionic/vue';
import { camera } from 'ionicons/icons';
import { computed } from 'vue';

import { useStore } from '@/store';
import { avatarUrl } from '@/util/avatar';
import { getPicture } from '@/util/picture';

const store = useStore();
const ionRouter = useIonRouter();

const username = computed(() => store.state.user.userName);
const hasOwnPicture = computed(() => !!store.state.user.pictureLocation);
const picture = computed(() => avatarUrl(username.value ?? '', store.state.user.pictureLocation));

const savePicture = (picture: string | null) => store.dispatch('updateUserPicture', picture);

const choosePicture = async (source: CameraSource.Camera | CameraSource.Photos) => {
  const picture = await getPicture(source);
  // Backing out of the camera or the picker keeps the current picture
  if (picture) {
    await savePicture(picture);
  }
};

const updatePicture = async () => {
  const buttons = [
    { text: 'Take Photo', handler: () => choosePicture(CameraSource.Camera) },
    { text: 'Choose from Library', handler: () => choosePicture(CameraSource.Photos) },
  ];
  if (hasOwnPicture.value) {
    buttons.push({ text: 'Use Initials', handler: () => savePicture(null) });
  }

  const actionSheet = await actionSheetController.create({
    header: 'Update Picture',
    buttons: [...buttons, { text: 'Cancel', role: 'cancel' }],
  });
  await actionSheet.present();
};

// Present an alert with the current username populated: Ok saves the new username, Cancel keeps it.
const changeUsername = async () => {
  const alert = await alertController.create({
    header: 'Change Username',
    buttons: [
      'Cancel',
      {
        text: 'Ok',
        handler: (data: { username: string }) => {
          // Returning false keeps the alert open, so the username can't be cleared.
          if (!data.username.trim()) return false;
          store.dispatch('setUserName', data.username.trim());
        },
      },
    ],
    inputs: [
      {
        type: 'text',
        name: 'username',
        value: username.value,
        placeholder: 'username',
      },
    ],
  });
  await alert.present();
};

const showToast = async (message: string) => {
  const toast = await toastController.create({ message, duration: 3000 });
  await toast.present();
};

// The demo accepts any password when signing in, so the new one only has to be entered twice the same way
const changePassword = async () => {
  const alert = await alertController.create({
    header: 'Change Password',
    message: 'This demo accepts any password, so it is not checked when you sign in.',
    buttons: [
      'Cancel',
      {
        text: 'Ok',
        handler: (data: { password: string; confirm: string }) => {
          if (!data.password) {
            alert.message = 'Enter a new password';
            return false;
          }
          if (data.password !== data.confirm) {
            alert.message = 'The passwords do not match';
            return false;
          }
          showToast('Your password has been changed.');
          return true;
        },
      },
    ],
    inputs: [
      {
        type: 'password',
        name: 'password',
        placeholder: 'New Password',
        attributes: { 'aria-label': 'New Password' },
      },
      {
        type: 'password',
        name: 'confirm',
        placeholder: 'Confirm Password',
        attributes: { 'aria-label': 'Confirm Password' },
      },
    ],
  });
  await alert.present();
};

const support = () => {
  ionRouter.navigate('/support', 'root', 'push');
};

// Asks before signing out, since it also forgets the picture
const logOutUser = async () => {
  const alert = await alertController.create({
    header: 'Sign Out?',
    buttons: [
      { text: 'Cancel', role: 'cancel' },
      {
        text: 'Sign Out',
        role: 'destructive',
        handler: async () => {
          await store.dispatch('logOut');
          ionRouter.navigate('/signin', 'root', 'push');
        },
      },
    ],
  });
  await alert.present();
};
</script>

<style scoped>
.account-profile {
  padding-top: 24px;
}

/* The picture is a button that opens the same options as Update Picture */
.user-avatar-button {
  position: relative;

  padding: 0;

  border-radius: 50%;

  background: none;

  cursor: pointer;
}

.user-avatar-button:focus-visible {
  outline: 2px solid var(--ion-color-primary);
  outline-offset: 4px;
}

.user-avatar {
  width: 120px;
  height: 120px;
}

.account-username {
  margin: 12px 0 24px;

  font-size: 22px;
  font-weight: 600;
}

/* A camera badge on the corner shows the picture can be changed */
.user-avatar-badge {
  display: flex;
  position: absolute;

  right: 4px;
  bottom: 4px;

  align-items: center;
  justify-content: center;

  width: 32px;
  height: 32px;

  /* The page color, so the badge looks cut out of the picture */
  border: 3px solid var(--background, var(--ion-background-color, #ffffff));
  border-radius: 50%;

  background: var(--ion-color-primary);
  color: var(--ion-color-primary-contrast);

  font-size: 16px;
}
</style>
