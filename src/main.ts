import { SplashScreen } from '@capacitor/splash-screen';
import { defineCustomElements as definePwaElements } from '@ionic/pwa-elements/loader';
import { IonicVue } from '@ionic/vue';
import { createApp } from 'vue';

import App from './App.vue';
import router from './router';
import store, { loadUserData } from './store';

/* Core CSS required for Ionic components to work properly */
import '@ionic/vue/css/core.css';

/* Basic CSS for apps built with Ionic */
import '@ionic/vue/css/normalize.css';
import '@ionic/vue/css/structure.css';
import '@ionic/vue/css/typography.css';

/* Optional CSS utils that can be commented out */
import '@ionic/vue/css/padding.css';
import '@ionic/vue/css/float-elements.css';
import '@ionic/vue/css/text-alignment.css';
import '@ionic/vue/css/text-transformation.css';
import '@ionic/vue/css/flex-utils.css';
import '@ionic/vue/css/display.css';

/* Theme variables */
import './theme/variables.css';
import './theme/custom.css';

/**
 * Ionic Dark Mode
 * -----------------------------------------------------
 * For more info, please see:
 * https://ionicframework.com/docs/theming/dark-mode
 */

// import '@ionic/vue/css/palettes/dark.always.css';
// import '@ionic/vue/css/palettes/dark.system.css';
import '@ionic/vue/css/palettes/dark.class.css';

/* Leaflet CSS */
import 'leaflet/dist/leaflet.css';

// Gives Capacitor Camera a camera view in the browser, where there is no native camera screen
definePwaElements(window);

const app = createApp(App).use(IonicVue).use(router).use(store);

// Restore the saved login before mounting so the menu shows the right account links.
Promise.all([router.isReady(), loadUserData()]).then(() => {
  app.mount('#app');
  SplashScreen.hide();
});
