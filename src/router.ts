import { createRouter, createWebHistory } from '@ionic/vue-router';
import type { RouteRecordRaw } from 'vue-router';

import store, { loadUserData } from './store';

const privateRoute: RouteRecordRaw['beforeEnter'] = async function () {
  // On a reload the saved login may not be restored yet.
  await loadUserData();
  if (!store.state.user.isAuthenticated) {
    return { name: 'signin' };
  }
  return true;
};

const ensureSessionData: RouteRecordRaw['beforeEnter'] = async function () {
  if (store.state.sessions.sessions.length === 0) {
    await store.dispatch('loadSessionData');
  }
  return true;
};

const ensureSpeakerData: RouteRecordRaw['beforeEnter'] = async function () {
  if (store.state.speakers.speakers.length === 0) {
    await store.dispatch('loadSpeakerData');
  }
  return true;
};

const routes: RouteRecordRaw[] = [
  {
    path: '/tutorial',
    name: 'tutorial',
    component: () => import('@/views/Tutorial.vue'),
  },
  {
    path: '/account',
    name: 'account',
    component: () => import('@/views/Account.vue'),
    beforeEnter: privateRoute,
  },
  {
    path: '/support',
    name: 'support',
    component: () => import('@/views/Support.vue'),
  },
  {
    path: '/settings',
    name: 'settings',
    component: () => import('@/views/Settings.vue'),
  },
  {
    path: '/signin',
    name: 'signin',
    component: () => import('@/views/Signin.vue'),
  },
  {
    path: '/signup',
    name: 'signup',
    component: () => import('@/views/Signup.vue'),
  },
  {
    path: '/tutorial',
    name: 'Tutorial',
    component: () => import('@/views/Tutorial.vue'),
  },
  {
    path: '/tabs',
    component: () => import('@/views/Tabs.vue'),
    children: [
      {
        path: 'schedule',
        name: 'schedule',
        component: () => import('@/views/SessionList.vue'),
      },
      {
        name: 'session-detail',
        path: 'schedule/session/:sessionId',
        component: () => import('@/views/SessionDetail.vue'),
        beforeEnter: ensureSessionData,
      },
      {
        path: 'schedule/speaker/:speakerId',
        name: 'schedule-speaker-detail',
        component: () => import('@/views/SpeakerDetail.vue'),
        beforeEnter: ensureSpeakerData,
      },
      {
        path: 'speakers',
        name: 'speakers',
        component: () => import('@/views/SpeakerList.vue'),
      },
      {
        path: 'speakers/speaker/:speakerId',
        name: 'speaker-detail',
        component: () => import('@/views/SpeakerDetail.vue'),
        beforeEnter: ensureSpeakerData,
      },
      {
        path: 'speakers/session/:sessionId',
        name: 'speaker-session-detail',
        component: () => import('@/views/SessionDetail.vue'),
        beforeEnter: ensureSessionData,
      },
      {
        path: 'map',
        name: 'map',
        component: () => import('@/views/Map.vue'),
      },
      {
        path: 'about',
        name: 'about',
        component: () => import('@/views/About.vue'),
      },
    ],
  },
  { path: '/', redirect: 'tutorial' },
  // An unknown address opens the schedule instead of an empty page
  { path: '/:pathMatch(.*)*', redirect: '/tabs/schedule' },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

export default router;
