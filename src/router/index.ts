import { createRouter, createWebHistory } from 'vue-router';
import { nextTick } from 'vue';

import AccessView from '@/views/AccessView.vue';
import VerificationPendingView from '@/views/VerificationPendingView.vue';
import { ApiError, onUnauthorized } from '@/services/apiClient';
import { clearSession, currentStudent, restoreSession } from '@/services/authService';
import MarketplaceView from '@/views/MarketplaceView.vue';
import ListingView from '@/views/ListingView.vue';
import PublicationView from '@/views/PublicationView.vue';
import PublicationReviewView from '@/views/PublicationReviewView.vue';
import ProfileView from '@/views/ProfileView.vue';
import SessionErrorView from '@/views/SessionErrorView.vue';
const ChatsView = () => import('@/views/ChatsView.vue');
import { createPreviewRoutes } from './previewRoutes';

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    ...createPreviewRoutes(),
    {
      path: '/inicio',
      name: 'catalog',
      component: MarketplaceView,
      meta: { requiresSession: true },
    },
    {
      path: '/guardados',
      name: 'saved',
      component: MarketplaceView,
      props: { mode: 'saved' },
      meta: { requiresSession: true },
    },
    {
      path: '/avisos/:id',
      name: 'listing',
      component: ListingView,
      meta: { requiresSession: true },
    },
    {
      path: '/publicar',
      name: 'publication',
      component: PublicationView,
      meta: { requiresSession: true },
    },
    {
      path: '/publicar/previsualizacion',
      name: 'publication-review',
      component: PublicationReviewView,
      meta: { requiresSession: true },
    },
    {
      path: '/mis-avisos/:id',
      name: 'own-listing',
      component: ListingView,
      props: { own: true },
      meta: { requiresSession: true },
    },
    {
      path: '/mis-avisos',
      name: 'my-listings',
      component: MarketplaceView,
      props: { mode: 'own' },
      meta: { requiresSession: true },
    },
    {
      path: '/notificaciones',
      name: 'notifications',
      component: () => import('@/views/NotificationsView.vue'),
      meta: { requiresSession: true },
    },
    { path: '/chats', name: 'chats', component: ChatsView, meta: { requiresSession: true } },
    {
      path: '/conversaciones/:id',
      name: 'conversation',
      component: ChatsView,
      meta: { requiresSession: true },
    },
    {
      path: '/conversaciones/:id/acuerdo',
      name: 'conversation-deal',
      component: ChatsView,
      meta: { requiresSession: true },
    },
    {
      path: '/conversaciones/:id/evidencias',
      name: 'conversation-evidences',
      component: ChatsView,
      meta: { requiresSession: true },
    },
    {
      path: '/conversaciones/:id/cierre',
      name: 'conversation-closeout',
      component: ChatsView,
      meta: { requiresSession: true },
    },
    { path: '/perfil', name: 'profile', component: ProfileView, meta: { requiresSession: true } },
    { path: '/ayuda', name: 'help', component: () => import('@/views/HelpView.vue') },
    { path: '/terminos', name: 'terms', component: () => import('@/views/TermsView.vue') },
    { path: '/soporte', name: 'support', component: () => import('@/views/SupportView.vue') },
    { path: '/sesion/reintentar', name: 'session-error', component: SessionErrorView },
    {
      path: '/',
      redirect: { name: 'catalog' },
    },
    {
      path: '/acceso/registro',
      name: 'register',
      component: AccessView,
      props: { mode: 'register' },
    },
    {
      path: '/acceso/iniciar-sesion',
      alias: '/acceso/ingresar',
      name: 'login',
      component: AccessView,
      props: { mode: 'login' },
    },
    { path: '/acceso/recuperar', name: 'forgot', component: AccessView, props: { mode: 'forgot' } },
    { path: '/acceso/restablecer', name: 'reset', component: AccessView, props: { mode: 'reset' } },
    {
      path: '/acceso/verificacion',
      name: 'verification-pending',
      component: VerificationPendingView,
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('@/views/NotFoundView.vue'),
    },
  ],
  scrollBehavior: (to) => (to.hash ? { el: to.hash, top: 24 } : { top: 0 }),
});

onUnauthorized(() => {
  clearSession();
  if (router.currentRoute.value.meta.requiresSession) void router.replace({ name: 'login' });
});
router.beforeEach(async (to) => {
  if (!to.meta.requiresSession) {
    // A student already signed in this tab goes to the catalog. Uses only in-memory state: access pages make no API calls.
    const signedIn =
      !!currentStudent.value &&
      to.path.startsWith('/acceso/') &&
      to.name !== 'verification-pending';
    return signedIn ? { name: 'catalog' } : true;
  }
  try {
    await restoreSession();
    return true;
  } catch (error) {
    return error instanceof ApiError && error.status === 401
      ? { name: 'login' }
      : { name: 'session-error', query: { returnTo: to.fullPath } };
  }
});
router.afterEach((to) => {
  const titles: Record<string, string> = {
    catalog: 'Inicio',
    saved: 'Guardados',
    chats: 'Chats',
    notifications: 'Notificaciones',
    publication: 'Publicar',
    profile: 'Perfil',
    login: 'Iniciar sesión',
    register: 'Crear cuenta',
    forgot: 'Recuperar acceso',
    reset: 'Restablecer contraseña',
    'verification-pending': 'Verificación',
    help: 'Ayuda',
    terms: 'Términos',
    support: 'Soporte',
    'not-found': 'Página no encontrada',
  };
  const page = typeof to.meta.title === 'string' ? to.meta.title : titles[String(to.name)];
  document.title = page ? `${page} · UPC-X` : 'UPC-X';
  void nextTick(() =>
    (
      document.getElementById(to.hash.slice(1)) ??
      document.getElementById('page-title') ??
      document.getElementById('auth-title')
    )?.focus({
      preventScroll: true,
    }),
  );
});
