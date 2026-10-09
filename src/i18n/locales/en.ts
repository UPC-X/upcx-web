import auth from './auth-en';

export default {
  auth,
  app: {
    name: 'UPC-X',
    skipToContent: 'Skip to content',
    language: 'Español',
    languageLabel: 'Change language to Spanish',
    footer: 'Marketplace for UPC students',
  },
  foundation: {
    eyebrow: 'TECHNICAL FOUNDATION',
    title: 'The new UPC-X frontend is ready to grow.',
    description:
      'Vue, PrimeVue, routing, and localization are connected. Product screens will be implemented on this foundation in the next increments.',
    status: 'Setup complete',
    nextTitle: 'Ready for the product flows',
    nextDescription:
      'The structure follows the visual tokens and information architecture defined in the report without implementing the 17 screens ahead of time.',
    capabilities: {
      vue: 'Vue 3 + TypeScript',
      router: 'Vue Router',
      ui: 'Themed PrimeVue',
      i18n: 'Spanish and English',
    },
  },
} as const;
