import { i18n } from '@/i18n';
const es = {
  eyebrow: 'ERROR 404',
  breadcrumb: 'No encontrada',
  title: 'Página no encontrada',
  text: 'La dirección no existe o ya no está disponible. Puedes volver al inicio o revisar la ayuda.',
  home: 'Ir al inicio',
  help: 'Ir a ayuda',
};
const en: typeof es = {
  eyebrow: 'ERROR 404',
  breadcrumb: 'Not found',
  title: 'Page not found',
  text: 'This address does not exist or is no longer available. You can go back to the home page or check the help center.',
  home: 'Go to home',
  help: 'Go to help',
};
export function installNotFoundMessages() {
  i18n.global.mergeLocaleMessage('es_419', { notFound: es });
  i18n.global.mergeLocaleMessage('en_US', { notFound: en });
}
