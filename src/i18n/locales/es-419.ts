import auth from './auth-es';

export default {
  auth,
  app: {
    restoring: 'Restaurando tu sesión…',
    waking: 'Despertando el servidor… Puede tomar hasta dos minutos.',
    name: 'UPC-X',
    skipToContent: 'Saltar al contenido',
    language: 'English',
    languageLabel: 'Cambiar idioma a inglés',
    footer: 'Marketplace entre estudiantes UPC',
  },
} as const;
