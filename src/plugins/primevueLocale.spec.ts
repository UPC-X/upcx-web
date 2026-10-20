import { describe, expect, it } from 'vitest';
import { applyPrimeLocale } from './primevueLocale';

describe('applyPrimeLocale', () => {
  it('names the dialog close button in Spanish and keeps the other PrimeVue labels', () => {
    const config = {
      locale: { emptyMessage: 'Sin resultados', aria: { close: 'Close', previous: 'Anterior' } },
    };
    applyPrimeLocale(config, 'es_419');
    expect(config.locale.aria).toEqual({ close: 'Cerrar', previous: 'Anterior' });
    expect(config.locale.emptyMessage).toBe('Sin resultados');
  });

  it('restores the English close label when the app switches back to English', () => {
    const config = { locale: { aria: { close: 'Cerrar' } } };
    applyPrimeLocale(config, 'en_US');
    expect(config.locale.aria.close).toBe('Close');
  });
});
