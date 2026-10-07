import { createRouter, createWebHistory } from 'vue-router';
import { nextTick } from 'vue';

import AccessView from '@/views/AccessView.vue';
import VerificationPendingView from '@/views/VerificationPendingView.vue';
import { createPreviewRoutes } from './previewRoutes';

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    ...createPreviewRoutes(),
    {
      path: '/',
      redirect: { name: 'register' },
    },
    {
      path: '/acceso/registro',
      name: 'register',
      component: AccessView,
      props: { mode: 'register' },
    },
    { path: '/acceso/ingresar', name: 'login', component: AccessView, props: { mode: 'login' } },
    { path: '/acceso/recuperar', name: 'forgot', component: AccessView, props: { mode: 'forgot' } },
    { path: '/acceso/restablecer', name: 'reset', component: AccessView, props: { mode: 'reset' } },
    {
      path: '/acceso/verificacion',
      name: 'verification-pending',
      component: VerificationPendingView,
    },
    { path: '/:pathMatch(.*)*', redirect: { name: 'register' } },
  ],
  scrollBehavior: () => ({ top: 0 }),
});

router.afterEach((to) => {
  document.title = typeof to.meta.title === 'string' ? to.meta.title : 'UPC-X';
  void nextTick(() => document.getElementById('auth-title')?.focus({ preventScroll: true }));
});
