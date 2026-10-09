import auth from './auth-es';

export default {
  auth,
  app: {
    name: 'UPC-X',
    skipToContent: 'Saltar al contenido',
    language: 'English',
    languageLabel: 'Cambiar idioma a inglés',
    footer: 'Marketplace entre estudiantes UPC',
  },
  foundation: {
    eyebrow: 'BASE TÉCNICA',
    title: 'El nuevo frontend de UPC-X está listo para crecer.',
    description:
      'Vue, PrimeVue, navegación e idiomas ya están conectados. Las pantallas del producto se implementarán sobre esta base en los siguientes incrementos.',
    status: 'Configuración completada',
    nextTitle: 'Preparado para los flujos del producto',
    nextDescription:
      'La estructura respeta los tokens visuales y la arquitectura de información definida en el reporte, sin adelantar las 17 pantallas.',
    capabilities: {
      vue: 'Vue 3 + TypeScript',
      router: 'Vue Router',
      ui: 'PrimeVue tematizado',
      i18n: 'Español e inglés',
    },
  },
} as const;
