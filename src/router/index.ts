import { createRouter, createWebHistory } from 'vue-router';
import { nextTick, watch } from 'vue';
import { i18n } from '@/i18n';
import { pageTitle } from './pageTitles';
import { chunkLoaded, reloadOnceForStaleChunk } from './staleChunk';

const AccessView = () => import('@/views/AccessView.vue');
const VerificationPendingView = () => import('@/views/VerificationPendingView.vue');
import { ApiError, onUnauthorized } from '@/services/apiClient';
import { clearSession, currentStudent, restoreSession } from '@/services/authService';
const MarketplaceView = () => import('@/views/MarketplaceView.vue');
const ListingView = () => import('@/views/ListingView.vue');
const PublicationView = () => import('@/views/PublicationView.vue');
const PublicationReviewView = () => import('@/views/PublicationReviewView.vue');
const ProfileView = () => import('@/views/ProfileView.vue');
const SessionErrorView = () => import('@/views/SessionErrorView.vue');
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
      // Payment evidence now travels as a chat photo; old links open the closeout of the same deal.
      path: '/conversaciones/:id/evidencias',
      name: 'conversation-evidences',
      redirect: (to) => ({ name: 'conversation-closeout', params: to.params, query: to.query }),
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
    {
      path: '/eliminar-cuenta',
      name: 'account-deletion',
      component: () => import('@/views/AccountDeletionView.vue'),
    },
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
  scrollBehavior: (to, _from, savedPosition) =>
    savedPosition ?? (to.hash ? { el: to.hash, top: 24 } : { top: 0 }),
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
router.onError((error, to) => {
  reloadOnceForStaleChunk(error, router.resolve(to.fullPath).href);
});
router.afterEach((to, _from, failure) => {
  if (!failure) chunkLoaded();
  document.title = pageTitle(String(to.name), i18n.global.locale.value, to.meta.title);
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
watch(i18n.global.locale, (locale) => {
  const route = router.currentRoute.value;
  document.title = pageTitle(String(route.name), locale, route.meta.title);
});
